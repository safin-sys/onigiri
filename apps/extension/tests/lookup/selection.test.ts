import { describe, expect, it } from 'vitest';
import {
  containsJapanese,
  extractJapaneseAtPoint,
  extractJapaneseSelection,
  MAX_SELECTION_LENGTH,
} from '../../utils/lookup/selection';

function createMockSelection(options: {
  text: string;
  isCollapsed?: boolean;
  rangeCount?: number;
  rect?: { top: number; left: number; right: number; bottom: number; width: number; height: number };
  anchorNode?: Node | null;
  focusNode?: Node | null;
}): Selection {
  const rect = options.rect ?? {
    top: 10,
    left: 20,
    right: 60,
    bottom: 30,
    width: 40,
    height: 20,
  };

  return {
    isCollapsed: options.isCollapsed ?? false,
    rangeCount: options.rangeCount ?? 1,
    anchorNode: options.anchorNode ?? null,
    focusNode: options.focusNode ?? null,
    toString: () => options.text,
    getRangeAt: () =>
      ({
        getBoundingClientRect: () => rect,
      }) as unknown as Range,
  } as unknown as Selection;
}

describe('containsJapanese', () => {
  it('detects hiragana, katakana, and kanji', () => {
    expect(containsJapanese('さくら')).toBe(true);
    expect(containsJapanese('リラックス')).toBe(true);
    expect(containsJapanese('冬至')).toBe(true);
    expect(containsJapanese('hello 冬至 world')).toBe(true);
  });

  it('rejects non-Japanese text', () => {
    expect(containsJapanese('')).toBe(false);
    expect(containsJapanese('hello world')).toBe(false);
    expect(containsJapanese('12345 !@#')).toBe(false);
  });
});

describe('extractJapaneseSelection', () => {
  it('extracts trimmed Japanese text and rect from a valid selection', () => {
    const selection = createMockSelection({ text: ' お風呂 ' });
    expect(extractJapaneseSelection(selection)).toEqual({
      text: 'お風呂',
      rect: { top: 10, left: 20, right: 60, bottom: 30, width: 40, height: 20 },
    });
  });

  it('returns null for collapsed, empty, or non-Japanese selections', () => {
    expect(extractJapaneseSelection(null)).toBeNull();
    expect(extractJapaneseSelection(createMockSelection({ text: '冬至', isCollapsed: true }))).toBeNull();
    expect(extractJapaneseSelection(createMockSelection({ text: '冬至', rangeCount: 0 }))).toBeNull();
    expect(extractJapaneseSelection(createMockSelection({ text: '   ' }))).toBeNull();
    expect(extractJapaneseSelection(createMockSelection({ text: 'English only' }))).toBeNull();
  });

  it('returns null when selection exceeds MAX_SELECTION_LENGTH', () => {
    const longText = 'あ'.repeat(MAX_SELECTION_LENGTH + 1);
    expect(extractJapaneseSelection(createMockSelection({ text: longText }))).toBeNull();
  });

  it('returns null for zero-sized bounding rects', () => {
    const selection = createMockSelection({
      text: '冬至',
      rect: { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 },
    });
    expect(extractJapaneseSelection(selection)).toBeNull();
  });

  it('ignores selections inside the popup container', () => {
    const insideNode = {} as Node;
    const container = {
      contains: (node: Node) => node === insideNode,
    } as unknown as Node;

    const selection = createMockSelection({
      text: '冬至',
      anchorNode: insideNode,
    });
    expect(extractJapaneseSelection(selection, container)).toBeNull();
  });
});

describe('extractJapaneseAtPoint', () => {
  function createMockDocument(
    text: string,
    offset: number,
    mode: 'position' | 'range' = 'position',
  ) {
    const textNode = { nodeType: 3, textContent: text } as unknown as Node;
    const rect = { top: 40, left: 50, right: 90, bottom: 60, width: 40, height: 20 };

    const doc = {
      createRange: () => ({
        setStart: () => {},
        setEnd: () => {},
        getBoundingClientRect: () => rect,
      }),
      ...(mode === 'position'
        ? {
            caretPositionFromPoint: () => ({ offsetNode: textNode, offset }),
          }
        : {
            caretRangeFromPoint: () => ({ startContainer: textNode, startOffset: offset }),
          }),
    } as unknown as Document;

    return { doc, textNode, rect };
  }

  it('extracts Japanese word at hovered point via caretPositionFromPoint', () => {
    const { doc, textNode, rect } = createMockDocument('今日は冬至です', 3, 'position');
    expect(extractJapaneseAtPoint(doc, 55, 45)).toEqual({
      text: '冬至です',
      node: textNode,
      startOffset: 3,
      rect,
    });
  });

  it('falls back to caretRangeFromPoint for Chrome compatibility', () => {
    const { doc, textNode, rect } = createMockDocument('お風呂に入る', 0, 'range');
    expect(extractJapaneseAtPoint(doc, 55, 45)).toEqual({
      text: 'お風呂に入る',
      node: textNode,
      startOffset: 0,
      rect,
    });
  });

  it('returns null when hovering non-Japanese text or inside popup container', () => {
    const { doc } = createMockDocument('hello world', 2, 'position');
    expect(extractJapaneseAtPoint(doc, 10, 10)).toBeNull();

    const { doc: jpDoc, textNode } = createMockDocument('冬至', 0, 'position');
    const container = { contains: (n: Node) => n === textNode } as unknown as Node;
    expect(extractJapaneseAtPoint(jpDoc, 10, 10, container)).toBeNull();
  });
});
