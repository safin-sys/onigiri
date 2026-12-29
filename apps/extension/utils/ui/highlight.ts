import type { SelectionRect } from '../lookup/selection';

/**
 * Programmatically highlights `length` characters starting at `startOffset` in `node`
 * and returns the resulting viewport bounding rect.
 */
export function selectTextRange(
  node: Node,
  startOffset: number,
  length: number,
): SelectionRect | null {
  if (!node.isConnected) return null;

  const maxLen = node.textContent?.length ?? startOffset;
  const endOffset = Math.min(startOffset + Math.max(1, length), maxLen);
  const range = document.createRange();
  range.setStart(node, startOffset);
  range.setEnd(node, endOffset);

  const selection = window.getSelection();
  if (selection) {
    selection.removeAllRanges();
    selection.addRange(range);
  }

  const rect = range.getBoundingClientRect();
  return rect.width === 0 && rect.height === 0
    ? null
    : {
        top: rect.top,
        left: rect.left,
        right: rect.right,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
      };
}
