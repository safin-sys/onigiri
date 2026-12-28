import fs from 'node:fs';
import path from 'node:path';
import { strToU8, zipSync } from 'fflate';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearDictionary } from '../../utils/dictionary/db';
import { handleLookupText } from '../../utils/lookup/lookup';
import { isLookupRequest, LOOKUP_MESSAGE_TYPE } from '../../utils/lookup/messaging';

const wasmPath = path.resolve(
  __dirname,
  '../../node_modules/lindera-wasm-web-ipadic/lindera_wasm_bg.wasm',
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

function buildSampleArchive(): Uint8Array {
  return zipSync({
    'index.json': strToU8(JSON.stringify({ title: 'Jitendex Test', revision: 'test-1' })),
    'term_bank_1.json': strToU8(
      JSON.stringify([
        ['冬至', 'とうじ', 'n', '', 100, ['winter solstice', 'winter solstice'], 1, ''],
        ['お風呂', 'おふろ', 'n', '', 120, ['bath (polite)'], 2, ''],
      ]),
    ),
  });
}

describe('messaging', () => {
  it('validates lookup requests with isLookupRequest', () => {
    expect(isLookupRequest({ type: LOOKUP_MESSAGE_TYPE, text: '冬至' })).toBe(true);
    expect(isLookupRequest({ type: 'other', text: '冬至' })).toBe(false);
    expect(isLookupRequest({ type: LOOKUP_MESSAGE_TYPE, text: 123 })).toBe(false);
    expect(isLookupRequest(null)).toBe(false);
    expect(isLookupRequest('冬至')).toBe(false);
  });
});

describe('handleLookupText', () => {
  beforeEach(async () => {
    await clearDictionary();
    vi.restoreAllMocks();
  });

  it('returns empty results for blank input', async () => {
    const res = await handleLookupText('   ', 'https://example.com/jitendex.zip');
    expect(res).toEqual({ ok: true, query: '', results: [] });
  });

  it('imports dictionary, tokenizes text, and returns deduplicated glosses and reading', async () => {
    const archive = buildSampleArchive();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(new Uint8Array(archive), { status: 200 }),
    );

    const res = await handleLookupText(' 冬至 お風呂 ', 'https://example.com/jitendex.zip');

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.query).toBe('冬至 お風呂');
    expect(res.results).toEqual([
      {
        surface: '冬至',
        baseForm: '冬至',
        reading: 'とうじ',
        glosses: ['winter solstice'],
      },
      {
        surface: 'お風呂',
        baseForm: 'お風呂',
        reading: 'おふろ',
        glosses: ['bath (polite)'],
      },
    ]);
  });

  it('handles unrecognized words gracefully with empty glosses', async () => {
    const archive = buildSampleArchive();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(new Uint8Array(archive), { status: 200 }),
    );

    const res = await handleLookupText('未知語', 'https://example.com/jitendex.zip');
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.results.length).toBeGreaterThan(0);
    expect(res.results.every((r) => r.glosses.length === 0)).toBe(true);
  });

  it('returns an error response when dictionary loading fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('Not Found', { status: 404, statusText: 'Not Found' }),
    );

    const res = await handleLookupText('冬至', 'https://example.com/missing.zip');
    expect(res).toEqual({
      ok: false,
      query: '冬至',
      error: 'Failed to fetch Jitendex archive (404 Not Found)',
    });
  });
});
