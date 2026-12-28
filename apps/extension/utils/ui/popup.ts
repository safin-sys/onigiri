import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { createShadowRootUi, type ShadowRootContentScriptUi } from 'wxt/utils/content-script-ui/shadow-root';
import type { LookupResponse, LookupWordResult } from '../lookup/messaging';
import type { SelectionRect } from '../lookup/selection';
import { buildFuriganaSegments } from './furigana';
import { computePopupPosition } from './popup-position';
import { POPUP_STYLES } from './popup-styles';

export interface LookupPopupController {
  readonly host: HTMLElement | null;
  isVisible: () => boolean;
  show: (anchorRect: SelectionRect, response: LookupResponse) => void;
  hide: () => void;
  destroy: () => void;
}

function renderRubyWord(container: HTMLElement, surface: string, reading?: string): void {
  const segments = buildFuriganaSegments(surface, reading);
  for (const segment of segments) {
    if (segment.reading) {
      const ruby = document.createElement('ruby');
      ruby.appendChild(document.createTextNode(segment.text));
      const rt = document.createElement('rt');
      rt.textContent = segment.reading;
      ruby.appendChild(rt);
      container.appendChild(ruby);
    } else {
      container.appendChild(document.createTextNode(segment.text));
    }
  }
}

function renderWordEntry(entry: LookupWordResult): HTMLElement {
  const section = document.createElement('section');
  section.className = 'onigiri-entry';

  const header = document.createElement('div');
  header.className = 'onigiri-header';

  const wordEl = document.createElement('span');
  wordEl.className = 'onigiri-word';
  renderRubyWord(wordEl, entry.surface, entry.reading);
  header.appendChild(wordEl);

  section.appendChild(header);

  if (entry.glosses.length > 0) {
    const list = document.createElement('ol');
    list.className = 'onigiri-meanings';
    for (const gloss of entry.glosses) {
      const item = document.createElement('li');
      item.textContent = gloss;
      list.appendChild(item);
    }
    section.appendChild(list);
  } else {
    const empty = document.createElement('p');
    empty.className = 'onigiri-empty';
    empty.textContent = 'No dictionary entry found.';
    section.appendChild(empty);
  }

  return section;
}

/**
 * Mounts a single reusable Shadow DOM lookup popup for the content script.
 */
export async function createLookupPopup(
  ctx: ContentScriptContext,
): Promise<LookupPopupController> {
  let cardEl: HTMLDivElement | null = null;
  let visible = false;

  const ui: ShadowRootContentScriptUi<HTMLDivElement> = await createShadowRootUi(ctx, {
    name: 'onigiri-lookup-popup',
    position: 'overlay',
    zIndex: 2147483647,
    onMount(container, shadow) {
      const style = document.createElement('style');
      style.textContent = POPUP_STYLES;
      shadow.appendChild(style);

      const card = document.createElement('div');
      card.className = 'onigiri-popup';
      card.setAttribute('role', 'dialog');
      card.setAttribute('aria-label', 'Onigiri dictionary lookup');
      container.appendChild(card);
      cardEl = card;
      return card;
    },
    onRemove() {
      cardEl = null;
      visible = false;
    },
  });

  ui.mount();

  const hide = () => {
    if (!cardEl || !visible) return;
    cardEl.classList.remove('is-visible');
    visible = false;
  };

  const show = (anchorRect: SelectionRect, response: LookupResponse) => {
    if (!cardEl) return;

    cardEl.replaceChildren();

    if (!response.ok) {
      const errEl = document.createElement('p');
      errEl.className = 'onigiri-error';
      errEl.textContent = response.error;
      cardEl.appendChild(errEl);
    } else if (response.results.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'onigiri-empty';
      empty.textContent = 'No dictionary entry found.';
      cardEl.appendChild(empty);
    } else {
      for (const entry of response.results) {
        cardEl.appendChild(renderWordEntry(entry));
      }
    }

    cardEl.classList.add('is-visible');
    visible = true;

    const measured = cardEl.getBoundingClientRect();
    const pos = computePopupPosition(
      anchorRect,
      { width: measured.width || 240, height: measured.height || 100 },
      { width: window.innerWidth, height: window.innerHeight },
    );

    cardEl.style.top = `${pos.top}px`;
    cardEl.style.left = `${pos.left}px`;
  };

  return {
    get host() {
      return ui.shadowHost;
    },
    isVisible: () => visible,
    show,
    hide,
    destroy: () => ui.remove(),
  };
}
