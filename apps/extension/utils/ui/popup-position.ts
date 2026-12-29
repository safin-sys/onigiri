import type { SelectionRect } from '../lookup/selection';

export interface PopupSize {
  width: number;
  height: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export interface PopupPosition {
  top: number;
  left: number;
}

/**
 * Computes fixed-position coordinates for the popup near `anchorRect`,
 * flipping above the anchor if it overflows the bottom edge and clamping
 * within `viewport` boundaries with `margin`.
 */
export function computePopupPosition(
  anchorRect: SelectionRect,
  popupSize: PopupSize,
  viewport: ViewportSize,
  offset = 8,
  margin = 8,
): PopupPosition {
  const maxLeft = Math.max(margin, viewport.width - popupSize.width - margin);
  const left = Math.min(Math.max(anchorRect.left, margin), maxLeft);

  const belowTop = anchorRect.bottom + offset;
  const aboveTop = anchorRect.top - popupSize.height - offset;

  let top = belowTop;
  if (belowTop + popupSize.height > viewport.height - margin && aboveTop >= margin) {
    top = aboveTop;
  }

  const maxTop = Math.max(margin, viewport.height - popupSize.height - margin);
  top = Math.min(Math.max(top, margin), maxTop);

  return { top, left };
}
