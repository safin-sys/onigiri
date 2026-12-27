import fs from 'node:fs';
import path from 'node:path';
import { strToU8, zipSync } from 'fflate';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearDictionary, lookupEntries } from '../utils/dictionary/db';
import {
  ensureJitendexImported,
  extractPlainDefinitions,
  importJitendexFromUrl,
  importJitendexZip,
  katakanaToHiragana,
  lookupToken,
  tokenizeAndLookup,
} from '../utils/dictionary/jitendex';

const wasmPath = path.resolve(
  __dirname,
  '../node_modules/lindera-wasm-web-ipadic/lindera_wasm_bg.wasm',
);

vi.mock('lindera-wasm-web-ipadic', async (importOriginal) => {
  const actual = await importOriginal<typeof import('lindera-wasm-web-ipadic')>();
  return {
    ...actual,
    default: vi.fn(async () => {
      const bytes = fs.readFileSync(wasmPath);
      return actual.initSync({ module: bytes });
    }),
  };
});

function buildSampleArchive() {
  return zipSync({
    'index.json': strToU8(JSON.stringify({ title: 'Jitendex Test', revision: 'test-1' })),
    'term_bank_1.json': strToU8(
      JSON.stringify([
        ['冬至', 'とうじ', 'n', '', 100, ['winter solstice'], 1, ''],
        ['も', 'も', 'prt', '', 80, ['too', 'also'], 2, ''],
        ['ゆず', 'ゆず', 'n', '', 70, ['yuzu'], 3, ''],
        ['の', 'の', 'prt', '', 90, ['possessive particle'], 4, ''],
      ]),
    ),
    'term_bank_2.json': strToU8(
      JSON.stringify([
        ['お風呂', 'おふろ', 'n', '', 120, ['bath (polite)'], 5, ''],
        ['風呂', 'ふろ', 'n', '', 100, ['bath'], 6, ''],
        ['で', 'で', 'prt', '', 85, ['at', 'in'], 7, ''],
        ['リラックス', 'リラックス', 'n', '', 60, ['relaxation'], 8, ''],
        ['食べる', 'たべる', 'v1', 'v1', 150, ['to eat'], 9, ''],
        ['ます', 'ます', 'aux-v', '', 100, ['polite auxiliary'], 10, ''],
        ['た', 'た', 'aux-v', '', 100, ['past auxiliary'], 11, ''],
        ['飲む', 'のむ', 'v5m', 'v5m', 140, ['to drink'], 12, ''],
        ['行く', 'いく', 'v5k-s', 'v5k-s', 140, ['to go'], 13, ''],
        ['美しい', 'うつくしい', 'adj-i', 'adj-i', 130, ['beautiful'], 14, ''],
        ['する', 'する', 'vs-i', 'vs-i', 160, ['to do'], 15, ''],
        ['ない', 'ない', 'aux-v', '', 110, ['not'], 16, ''],
        ['した', 'した', 'n', '', 95, ['below', 'under'], 17, ''],
        ['開く', 'あく', 'v5k', 'v5k', 120, ['to open (intransitive)'], 18, ''],
        ['開く', 'ひらく', 'v5k', 'v5k', 110, ['to open (transitive)'], 19, ''],
      ]),
    ),
  });
}

describe('jitendex', () => {
  beforeEach(async () => {
    await clearDictionary();
    vi.restoreAllMocks();
  });

  it('converts katakana readings to hiragana', () => {
    expect(katakanaToHiragana('トウジ')).toBe('とうじ');
    expect(katakanaToHiragana('オフロ')).toBe('おふろ');
    expect(katakanaToHiragana('冬至ABC')).toBe('冬至ABC');
  });

  it('extracts only glossary items from Jitendex structured content and skips rt furigana', () => {
    const structured = [
      'plain gloss',
      {
        type: 'structured-content',
        content: [
          {
            tag: 'span',
            data: { content: 'part-of-speech-info' },
            content: 'noun',
          },
          {
            tag: 'ul',
            data: { content: 'glossary' },
            content: [
              {
                tag: 'li',
                content: [
                  'bath',
                  { tag: 'rt', content: 'ふろ' },
                ],
              },
              { tag: 'li', content: 'bathtub' },
            ],
          },
          {
            tag: 'div',
            data: { content: 'attribution' },
            content: 'JMdict',
          },
        ],
      },
    ];

    expect(extractPlainDefinitions(structured)).toEqual(['plain gloss', 'bath', 'bathtub']);
  });

  it('throws when importing an archive without index.json', async () => {
    const badZip = zipSync({
      'term_bank_1.json': strToU8('[]'),
    });

    await expect(importJitendexZip(badZip)).rejects.toThrow('missing index.json');
  });

  it('imports multiple term banks, reports progress, and looks up entries', async () => {
    const progressEvents: Array<{ file: string; entriesImported: number }> = [];
    const meta = await importJitendexZip(buildSampleArchive(), (p) => progressEvents.push(p));

    expect(meta.title).toBe('Jitendex Test');
    expect(meta.revision).toBe('test-1');
    expect(meta.entriesCount).toBe(19);
    expect(progressEvents).toEqual([
      { file: 'term_bank_1.json', entriesImported: 4 },
      { file: 'term_bank_2.json', entriesImported: 19 },
    ]);

    const results = await lookupEntries('お風呂', 'おふろ');
    expect(results).toHaveLength(1);
    expect(results[0]?.definitions).toEqual(['bath (polite)']);
  });

  it('imports from URL and deduplicates ensureJitendexImported calls', async () => {
    const archive = buildSampleArchive();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      return new Response(Uint8Array.from(archive), { status: 200 });
    });

    const [first, second] = await Promise.all([
      ensureJitendexImported('https://example.com/jitendex.zip'),
      ensureJitendexImported('https://example.com/jitendex.zip'),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(first.entriesCount).toBe(19);
    expect(second.entriesCount).toBe(19);

    // Subsequent call should read from IndexedDB without fetching
    const cached = await ensureJitendexImported('https://example.com/jitendex.zip');
    expect(cached.revision).toBe('test-1');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('throws on non-ok HTTP response in importJitendexFromUrl', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(null, { status: 404, statusText: 'Not Found' }),
    );

    await expect(importJitendexFromUrl('https://example.com/missing.zip')).rejects.toThrow(
      '404 Not Found',
    );
  });

  it('looks up a single token using baseForm and reading', async () => {
    await importJitendexZip(buildSampleArchive());

    const entries = await lookupToken({
      surface: '冬至',
      baseForm: '冬至',
      reading: 'トウジ',
      byteStart: 0,
      byteEnd: 6,
      wordId: 1,
      partOfSpeech: '名詞',
    });

    expect(entries).toHaveLength(1);
    expect(entries[0]?.definitions).toEqual(['winter solstice']);
  });

  it('tokenizes text and merges compounds like お風呂 using longest-match', async () => {
    await importJitendexZip(buildSampleArchive());

    const results = await tokenizeAndLookup('冬至 カピバラも「ゆず」のお風呂でリラックス');
    const summary = results
      .filter((r) => r.token.surface.trim().length > 0)
      .map((r) => ({ entry: r.token.surface, meanings: r.glosses }));

    expect(summary).toEqual([
      { entry: '冬至', meanings: ['winter solstice'] },
      { entry: 'カピバラ', meanings: [] },
      { entry: 'も', meanings: ['too', 'also'] },
      { entry: '「', meanings: [] },
      { entry: 'ゆず', meanings: ['yuzu'] },
      { entry: '」', meanings: [] },
      { entry: 'の', meanings: ['possessive particle'] },
      { entry: 'お風呂', meanings: ['bath (polite)'] },
      { entry: 'で', meanings: ['at', 'in'] },
      { entry: 'リラックス', meanings: ['relaxation'] },
    ]);
  });

  it('looks up conjugated verb tokens even when reading differs from dictionary form', async () => {
    await importJitendexZip(buildSampleArchive());

    const entries = await lookupToken({
      surface: '食べました',
      baseForm: '食べる',
      reading: 'タベマシタ',
      byteStart: 0,
      byteEnd: 15,
      wordId: 1,
      partOfSpeech: '動詞',
    });

    expect(entries).toHaveLength(1);
    expect(entries[0]?.term).toBe('食べる');
    expect(entries[0]?.definitions).toEqual(['to eat']);
  });

  it('falls back to surface when baseForm is "*" or omitted', async () => {
    await importJitendexZip(buildSampleArchive());

    const entries = await lookupToken({
      surface: 'ゆず',
      baseForm: '*',
      byteStart: 0,
      byteEnd: 6,
      wordId: 1,
      partOfSpeech: '名詞',
    });

    expect(entries).toHaveLength(1);
    expect(entries[0]?.definitions).toEqual(['yuzu']);
  });

  it('returns all homograph entries when conjugated reading does not match any reading', async () => {
    await importJitendexZip(buildSampleArchive());

    const entries = await lookupToken({
      surface: '開いた',
      baseForm: '開く',
      reading: 'アイタ',
      byteStart: 0,
      byteEnd: 9,
      wordId: 1,
      partOfSpeech: '動詞',
    });

    expect(entries.map((e) => e.reading)).toEqual(['あく', 'ひらく']);
  });

  it('resolves conjugated verbs and i-adjectives without merging into false compounds', async () => {
    await importJitendexZip(buildSampleArchive());

    const cases: Array<{ input: string; expectedHeadGloss: string }> = [
      { input: '食べました', expectedHeadGloss: 'to eat' },
      { input: '食べませんでした', expectedHeadGloss: 'to eat' },
      { input: '飲んだ', expectedHeadGloss: 'to drink' },
      { input: '行かなかった', expectedHeadGloss: 'to go' },
      { input: '美しかった', expectedHeadGloss: 'beautiful' },
      { input: 'しなかった', expectedHeadGloss: 'to do' },
    ];

    for (const { input, expectedHeadGloss } of cases) {
      const results = await tokenizeAndLookup(input);
      expect(results[0]?.glosses).toContain(expectedHeadGloss);
    }

    // Ensure `した` (suru + past) is not merged into the noun `した` ("below")
    const shitaResults = await tokenizeAndLookup('した');
    expect(shitaResults.map((r) => r.token.surface)).toEqual(['し', 'た']);
    expect(shitaResults[0]?.glosses).toEqual(['to do']);
  });
});
