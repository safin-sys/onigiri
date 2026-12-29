export const MAX_SELECTION_LENGTH = 100;
export const MAX_HOVER_LENGTH = 24;

export interface SelectionRect {
  top: number;
  left: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface SelectedJapaneseText {
  text: string;
  rect: SelectionRect;
}

export interface HoveredJapaneseText extends SelectedJapaneseText {
  node: Node;
  startOffset: number;
}

const JAPANESE_CHAR_REGEX = /[\u3040-\u309F\u30A0-\u30FF\u3400-\u4DBF\u4E00-\u9FFF]/;
const JAPANESE_WORD_CHAR_REGEX = /[\u3040-\u309F\u30A0-\u30FF\u3400-\u4DBF\u4E00-\u9FFF々ー]/;

/**
 * Returns true if `text` contains at least one Hiragana, Katakana, or Kanji character.
 */
export function containsJapanese(text: string): boolean {
  return JAPANESE_CHAR_REGEX.test(text);
}

function isNodeInside(node: Node | null, container: Node | null | undefined): boolean {
  if (!node || !container) return false;
  return container === node || container.contains(node);
}

/**
 * Extracts trimmed Japanese text and its viewport bounding rect from a DOM Selection.
 * Returns null if the selection is empty, non-Japanese, too long, or inside `ignoreContainer`.
 */
export function extractJapaneseSelection(
  selection: Selection | null,
  ignoreContainer?: Node | null,
): SelectedJapaneseText | null {
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
    return null;
  }

  if (
    isNodeInside(selection.anchorNode, ignoreContainer) ||
    isNodeInside(selection.focusNode, ignoreContainer)
  ) {
    return null;
  }

  const text = selection.toString().trim();
  if (!text || text.length > MAX_SELECTION_LENGTH || !containsJapanese(text)) {
    return null;
  }

  const rect = selection.getRangeAt(0).getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) {
    return null;
  }

  return {
    text,
    rect: {
      top: rect.top,
      left: rect.left,
      right: rect.right,
      bottom: rect.bottom,
      width: rect.width,
      height: rect.height,
    },
  };
}

interface CaretLocation {
  node: Node;
  offset: number;
}

type CaretPositionDocument = Document & {
  caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
  caretRangeFromPoint?: (x: number, y: number) => Range | null;
};

function getCaretLocationFromPoint(doc: Document, x: number, y: number): CaretLocation | null {
  const caretDoc = doc as CaretPositionDocument;
  if (typeof caretDoc.caretPositionFromPoint === 'function') {
    const pos = caretDoc.caretPositionFromPoint(x, y);
    if (pos) return { node: pos.offsetNode, offset: pos.offset };
  }

  if (typeof caretDoc.caretRangeFromPoint === 'function') {
    const range = caretDoc.caretRangeFromPoint(x, y);
    if (range) return { node: range.startContainer, offset: range.startOffset };
  }

  return null;
}

/**
 * Extracts a Japanese text slice starting at the hovered viewport coordinates `(x, y)`
 * and returns it along with the text node, start offset, and bounding rect.
 */
export function extractJapaneseAtPoint(
  doc: Document,
  x: number,
  y: number,
  ignoreContainer?: Node | null,
): HoveredJapaneseText | null {
  const caret = getCaretLocationFromPoint(doc, x, y);
  if (!caret || isNodeInside(caret.node, ignoreContainer)) {
    return null;
  }

  // Node.TEXT_NODE === 3
  if (caret.node.nodeType !== 3) {
    return null;
  }

  const content = caret.node.textContent ?? '';
  if (!content) return null;

  let start = Math.min(caret.offset, content.length - 1);
  if (start < 0) return null;

  if (!JAPANESE_WORD_CHAR_REGEX.test(content[start]!)) {
    if (start > 0 && JAPANESE_WORD_CHAR_REGEX.test(content[start - 1]!)) {
      start -= 1;
    } else {
      return null;
    }
  }

  let end = start;
  while (
    end < content.length &&
    end - start < MAX_HOVER_LENGTH &&
    JAPANESE_WORD_CHAR_REGEX.test(content[end]!)
  ) {
    end += 1;
  }

  const text = content.slice(start, end).trim();
  if (!text || !containsJapanese(text)) {
    return null;
  }

  const range = doc.createRange();
  range.setStart(caret.node, start);
  range.setEnd(caret.node, end);
  const rect = range.getBoundingClientRect();

  return {
    text,
    node: caret.node,
    startOffset: start,
    rect:
      rect.width === 0 && rect.height === 0
        ? { top: y, left: x, right: x, bottom: y, width: 1, height: 1 }
        : {
            top: rect.top,
            left: rect.left,
            right: rect.right,
            bottom: rect.bottom,
            width: rect.width,
            height: rect.height,
          },
  };
}
