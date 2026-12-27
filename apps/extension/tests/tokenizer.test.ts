import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const wasmPath = path.resolve(
  __dirname,
  '../node_modules/lindera-wasm-web-ipadic/lindera_wasm_bg.wasm',
);

let initCallCount = 0;
let shouldFailNextInit = false;

vi.mock('lindera-wasm-web-ipadic', async (importOriginal) => {
  const actual = await importOriginal<typeof import('lindera-wasm-web-ipadic')>();
  return {
    ...actual,
    default: vi.fn(async () => {
      initCallCount += 1;
      if (shouldFailNextInit) {
        shouldFailNextInit = false;
        throw new Error('Mock WASM init failure');
      }
      const bytes = fs.readFileSync(wasmPath);
      return actual.initSync({ module: bytes });
    }),
  };
});

describe('tokenizer', () => {
  beforeEach(() => {
    initCallCount = 0;
    shouldFailNextInit = false;
    vi.resetModules();
  });

  it('retries initialization if a previous init failed', async () => {
    shouldFailNextInit = true;
    const { tokenizeJapanese } = await import('../utils/tokenizer');

    await expect(tokenizeJapanese('冬至')).rejects.toThrow('Mock WASM init failure');

    const tokens = await tokenizeJapanese('冬至');
    expect(tokens.map((t) => t.surface)).toEqual(['冬至']);
    expect(initCallCount).toBe(2);
  });

  it('tokenizes Japanese text and caches the tokenizer instance', async () => {
    const { tokenizeJapanese } = await import('../utils/tokenizer');

    const tokens = await tokenizeJapanese('冬至 カピバラも「ゆず」のお風呂でリラックス');
    expect(tokens.map((t) => t.surface)).toEqual([
      '冬至',
      'カピバラ',
      'も',
      '「',
      'ゆず',
      '」',
      'の',
      'お',
      '風呂',
      'で',
      'リラックス',
    ]);

    expect(tokens[0]).toMatchObject({
      surface: '冬至',
      baseForm: '冬至',
      partOfSpeech: '名詞',
      reading: 'トウジ',
    });
    expect(tokens[1]).toMatchObject({
      surface: 'カピバラ',
      partOfSpeech: 'UNK',
    });

    await tokenizeJapanese('お風呂');
    expect(initCallCount).toBe(1);
  });

  it('returns an empty array for empty input', async () => {
    const { tokenizeJapanese } = await import('../utils/tokenizer');
    expect(await tokenizeJapanese('')).toEqual([]);
  });
});
