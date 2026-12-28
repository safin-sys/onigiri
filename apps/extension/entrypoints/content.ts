import { requestLookup } from '../utils/lookup/client';
import {
  extractJapaneseAtPoint,
  extractJapaneseSelection,
  type HoveredJapaneseText,
  type SelectionRect,
} from '../utils/lookup/selection';
import { selectTextRange } from '../utils/ui/highlight';
import { createLookupPopup } from '../utils/ui/popup';

export default defineContentScript({
  matches: ['<all_urls>'],
  async main(ctx) {
    const popup = await createLookupPopup(ctx);
    let activeRequestId = 0;
    let lastPointer: { x: number; y: number } | null = null;
    let lastHoverTarget: { node: Node; startOffset: number } | null = null;
    let isProgrammaticSelection = false;
    let openedFromSelection = false;

    const highlightHoveredWord = (hovered: HoveredJapaneseText, length: number): SelectionRect => {
      isProgrammaticSelection = true;
      try {
        return selectTextRange(hovered.node, hovered.startOffset, length) ?? hovered.rect;
      } finally {
        isProgrammaticSelection = false;
      }
    };

    const runSelectionLookup = async (text: string, rect: SelectionRect) => {
      const requestId = ++activeRequestId;
      try {
        const response = await requestLookup(text);
        if (ctx.isInvalid || requestId !== activeRequestId || !response) return;

        openedFromSelection = true;
        popup.show(rect, response);
      } catch (err) {
        if (!ctx.isInvalid) {
          console.warn('[Onigiri] Failed to send lookup message:', err);
        }
      }
    };

    const runHoverLookup = async (hovered: HoveredJapaneseText) => {
      const requestId = ++activeRequestId;
      try {
        const response = await requestLookup(hovered.text);
        if (ctx.isInvalid || requestId !== activeRequestId || !response) return;

        openedFromSelection = false;

        if (response.ok && response.results.length > 0) {
          const firstResult = response.results[0]!;
          const matchLen = Math.min(firstResult.surface.length, hovered.text.length);
          const wordRect = highlightHoveredWord(hovered, matchLen);
          popup.show(wordRect, { ...response, results: [firstResult] });
        } else {
          const wordRect = highlightHoveredWord(hovered, hovered.text.length);
          popup.show(wordRect, response);
        }
      } catch (err) {
        if (!ctx.isInvalid) {
          console.warn('[Onigiri] Failed to send lookup message:', err);
        }
      }
    };

    const triggerHoverAtPoint = (x: number, y: number) => {
      const hovered = extractJapaneseAtPoint(document, x, y, popup.host);
      if (!hovered) return;

      if (
        lastHoverTarget?.node === hovered.node &&
        lastHoverTarget.startOffset === hovered.startOffset
      ) {
        return;
      }

      lastHoverTarget = { node: hovered.node, startOffset: hovered.startOffset };
      void runHoverLookup(hovered);
    };

    const onMouseMove = (event: MouseEvent) => {
      lastPointer = { x: event.clientX, y: event.clientY };
      if (!event.ctrlKey || event.altKey || event.metaKey) return;
      if (popup.host && event.composedPath().includes(popup.host)) return;
      triggerHoverAtPoint(event.clientX, event.clientY);
    };

    const onMouseUp = () => {
      const selected = extractJapaneseSelection(window.getSelection(), popup.host);
      if (selected) {
        lastHoverTarget = null;
        void runSelectionLookup(selected.text, selected.rect);
      }
    };

    const onMouseDown = (event: MouseEvent) => {
      if (!popup.isVisible()) return;
      if (popup.host && event.composedPath().includes(popup.host)) return;
      activeRequestId += 1;
      lastHoverTarget = null;
      popup.hide();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && popup.isVisible()) {
        activeRequestId += 1;
        lastHoverTarget = null;
        popup.hide();
        return;
      }

      if (
        event.key === 'Control' &&
        !event.repeat &&
        !event.altKey &&
        !event.metaKey &&
        lastPointer
      ) {
        lastHoverTarget = null;
        triggerHoverAtPoint(lastPointer.x, lastPointer.y);
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === 'Control') {
        lastHoverTarget = null;
        return;
      }

      if (event.shiftKey || event.key.startsWith('Arrow')) {
        const selected = extractJapaneseSelection(window.getSelection(), popup.host);
        if (selected) {
          lastHoverTarget = null;
          void runSelectionLookup(selected.text, selected.rect);
        }
      }
    };

    const onSelectionChange = () => {
      if (isProgrammaticSelection || !openedFromSelection || !popup.isVisible()) return;
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed) {
        activeRequestId += 1;
        popup.hide();
      }
    };

    document.addEventListener('mousemove', onMouseMove, { passive: true });
    document.addEventListener('mouseup', onMouseUp);
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    document.addEventListener('selectionchange', onSelectionChange);

    ctx.onInvalidated(() => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('selectionchange', onSelectionChange);
      popup.destroy();
    });
  },
});
