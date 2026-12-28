import { describe, expect, it } from 'vitest';
import { computePopupPosition } from '../../utils/ui/popup-position';

describe('computePopupPosition', () => {
  const viewport = { width: 1000, height: 800 };
  const popupSize = { width: 300, height: 150 };

  it('places popup below the anchor when space is available', () => {
    const pos = computePopupPosition(
      { top: 100, left: 200, right: 260, bottom: 120, width: 60, height: 20 },
      popupSize,
      viewport,
    );
    expect(pos).toEqual({ top: 128, left: 200 });
  });

  it('flips popup above the anchor when near the bottom viewport edge', () => {
    const pos = computePopupPosition(
      { top: 700, left: 200, right: 260, bottom: 720, width: 60, height: 20 },
      popupSize,
      viewport,
    );
    expect(pos).toEqual({ top: 542, left: 200 });
  });

  it('clamps popup horizontally within viewport edges', () => {
    const rightEdge = computePopupPosition(
      { top: 100, left: 950, right: 990, bottom: 120, width: 40, height: 20 },
      popupSize,
      viewport,
    );
    expect(rightEdge.left).toBe(692);

    const leftEdge = computePopupPosition(
      { top: 100, left: -20, right: 20, bottom: 120, width: 40, height: 20 },
      popupSize,
      viewport,
    );
    expect(leftEdge.left).toBe(8);
  });
});
