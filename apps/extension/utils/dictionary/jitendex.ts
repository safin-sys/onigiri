import { unzipSync } from 'fflate';
import { tokenizeJapanese, type JapaneseToken } from '../tokenizer';
import {
  clearDictionary,
  getDictionaryMeta,
  insertDictionaryBatch,
  lookupEntries,
  setDictionaryMeta,
} from './db';
import type {
  DictionaryEntry,
  DictionaryMeta,
  TokenWithDefinitions,
  YomitanIndex,
  YomitanTermTuple,
} from './types';

const BATCH_SIZE = 5000;
const MAX_COMPOUND_TOKENS = 4;

export interface ImportProgress {
  file: string;
  entriesImported: number;
}

function splitTags(tags: string | null | undefined): string[] {
  if (!tags) return [];
  return tags.trim().split(/\s+/).filter(Boolean);
}

/**
 * Converts Katakana characters (as returned by Lindera IPADIC) to Hiragana
 * so readings match Yomitan/Jitendex kana headwords.
 */
export function katakanaToHiragana(text: string): string {
  return text.replace(/[\u30A1-\u30F6]/g, (char) =>
    String.fromCharCode(char.charCodeAt(0) - 0x60),
  );
}

/**
 * Extracts individual meaning strings from Yomitan/Jitendex definitions
 * (targeting `data.content === "glossary"` list items in structured content).
 */
export function extractPlainDefinitions(definitions: unknown[]): string[] {
  const glosses: string[] = [];

  const collectText = (node: unknown): string => {
    if (typeof node === 'string') return node;
    if (Array.isArray(node)) return node.map(collectText).join('');
    if (node && typeof node === 'object') {
      const record = node as Record<string, unknown>;
      if (record.tag === 'rt') return '';
      if ('content' in record) return collectText(record.content);
      if ('text' in record && typeof record.text === 'string') return record.text;
    }
    return '';
  };

  const visitStructured = (node: unknown): void => {
    if (Array.isArray(node)) {
      for (const item of node) visitStructured(item);
      return;
    }
    if (!node || typeof node !== 'object') return;

    const record = node as Record<string, unknown>;
    const data = record.data as Record<string, unknown> | undefined;

    if (data?.content === 'glossary') {
      const items = Array.isArray(record.content) ? record.content : [record.content];
      for (const item of items) {
        const text = collectText(item).trim();
        if (text) glosses.push(text);
      }
      return;
    }

    if ('content' in record) {
      visitStructured(record.content);
    }
  };

  for (const def of definitions) {
    if (typeof def === 'string') {
      const trimmed = def.trim();
      if (trimmed) glosses.push(trimmed);
    } else {
      visitStructured(def);
    }
  }

  return glosses;
}

/**
 * Imports a Jitendex (Yomitan-format) `.zip` archive into IndexedDB.
 */
export async function importJitendexZip(
  zipData: ArrayBuffer | Uint8Array,
  onProgress?: (progress: ImportProgress) => void,
): Promise<DictionaryMeta> {
  const bytes = zipData instanceof Uint8Array ? zipData : new Uint8Array(zipData);
  const files = unzipSync(bytes);
  const decoder = new TextDecoder();

  const indexBytes = files['index.json'];
  if (!indexBytes) {
    throw new Error('Invalid Yomitan dictionary archive: missing index.json');
  }
  const index = JSON.parse(decoder.decode(indexBytes)) as YomitanIndex;

  const termBankFiles = Object.keys(files)
    .filter((name) => /^term_bank_\d+\.json$/.test(name))
    .sort((a, b) => {
      const numA = Number.parseInt(a.match(/\d+/)?.[0] ?? '0', 10);
      const numB = Number.parseInt(b.match(/\d+/)?.[0] ?? '0', 10);
      return numA - numB;
    });

  await clearDictionary();

  let entriesImported = 0;
  for (const fileName of termBankFiles) {
    const tuples = JSON.parse(decoder.decode(files[fileName])) as YomitanTermTuple[];
    const batch: DictionaryEntry[] = [];

    for (const [
      term,
      reading,
      definitionTags,
      rules,
      score,
      definitions,
      sequence,
      termTags,
    ] of tuples) {
      batch.push({
        term,
        reading: reading || term,
        definitionTags: splitTags(definitionTags),
        rules: splitTags(rules),
        score,
        definitions,
        sequence,
        termTags: splitTags(termTags),
      });

      if (batch.length >= BATCH_SIZE) {
        await insertDictionaryBatch(batch.splice(0, batch.length));
      }
    }

    if (batch.length > 0) {
      await insertDictionaryBatch(batch);
    }

    entriesImported += tuples.length;
    onProgress?.({ file: fileName, entriesImported });
  }

  const meta: DictionaryMeta = {
    id: 'jitendex',
    title: index.title || 'Jitendex',
    revision: index.revision || 'unknown',
    entriesCount: entriesImported,
    importedAt: Date.now(),
  };
  await setDictionaryMeta(meta);
  return meta;
}

let importPromise: Promise<DictionaryMeta> | null = null;

/**
 * Fetches and imports a Jitendex `.zip` archive from a URL.
 */
export async function importJitendexFromUrl(
  url: string,
  onProgress?: (progress: ImportProgress) => void,
): Promise<DictionaryMeta> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch Jitendex archive (${response.status} ${response.statusText})`);
  }
  const buffer = await response.arrayBuffer();
  return importJitendexZip(buffer, onProgress);
}

/**
 * Ensures Jitendex is imported into IndexedDB, fetching from `url` only if not already present.
 */
export async function ensureJitendexImported(
  url: string,
  onProgress?: (progress: ImportProgress) => void,
): Promise<DictionaryMeta> {
  const existing = await getDictionaryMeta();
  if (existing) return existing;

  if (!importPromise) {
    importPromise = importJitendexFromUrl(url, onProgress).finally(() => {
      importPromise = null;
    });
  }
  return importPromise;
}

/**
 * Looks up Jitendex entries for a single Lindera token using its base form and reading.
 */
export async function lookupToken(token: JapaneseToken): Promise<DictionaryEntry[]> {
  const lookupSurface =
    token.baseForm && token.baseForm !== '*' ? token.baseForm : token.surface;
  const hiraganaReading = token.reading ? katakanaToHiragana(token.reading) : undefined;

  return lookupEntries(lookupSurface, hiraganaReading);
}

function mergeTokenSlice(slice: JapaneseToken[]): JapaneseToken {
  const first = slice[0]!;
  const last = slice[slice.length - 1]!;
  const surface = slice.map((t) => t.surface).join('');
  const lastBase = last.baseForm && last.baseForm !== '*' ? last.baseForm : last.surface;
  const baseForm = slice.slice(0, -1).map((t) => t.surface).join('') + lastBase;
  const hasAllReadings = slice.every((t) => Boolean(t.reading));

  return {
    surface,
    byteStart: first.byteStart,
    byteEnd: last.byteEnd,
    wordId: last.wordId,
    partOfSpeech: last.partOfSpeech,
    partOfSpeechSubcategory1: last.partOfSpeechSubcategory1,
    partOfSpeechSubcategory2: last.partOfSpeechSubcategory2,
    partOfSpeechSubcategory3: last.partOfSpeechSubcategory3,
    conjugationForm: last.conjugationForm,
    conjugationType: last.conjugationType,
    baseForm,
    reading: hasAllReadings ? slice.map((t) => t.reading).join('') : undefined,
    pronunciation: slice.every((t) => Boolean(t.pronunciation))
      ? slice.map((t) => t.pronunciation).join('')
      : undefined,
  };
}

/**
 * Tokenizes Japanese text with Lindera and resolves definitions using Yomitan-style
 * longest-match lookup against Jitendex (merging split compounds like `お` + `風呂`).
 */
export async function tokenizeAndLookup(text: string): Promise<TokenWithDefinitions[]> {
  const tokens = await tokenizeJapanese(text);
  const results: TokenWithDefinitions[] = [];

  let i = 0;
  while (i < tokens.length) {
    const current = tokens[i];
    if (!current) break;

    if (!current.surface.trim()) {
      results.push({ token: current, entries: [], glosses: [] });
      i += 1;
      continue;
    }

    if (current.partOfSpeech === '記号' || current.partOfSpeech === '助動詞') {
      const entries = await lookupToken(current);
      const glosses = entries.flatMap((entry) => extractPlainDefinitions(entry.definitions));
      results.push({ token: current, entries, glosses });
      i += 1;
      continue;
    }

    let maxLen = 1;
    while (maxLen < MAX_COMPOUND_TOKENS && i + maxLen < tokens.length) {
      const nextToken = tokens[i + maxLen];
      if (
        !nextToken ||
        !nextToken.surface.trim() ||
        nextToken.partOfSpeech === '記号' ||
        nextToken.partOfSpeech === '助動詞'
      ) {
        break;
      }
      maxLen += 1;
    }

    let matched = false;
    for (let len = maxLen; len >= 2; len -= 1) {
      const slice = tokens.slice(i, i + len);
      const merged = mergeTokenSlice(slice);
      const reading = merged.reading ? katakanaToHiragana(merged.reading) : undefined;

      let entries = await lookupEntries(merged.surface, reading);
      if (entries.length === 0 && merged.baseForm && merged.baseForm !== merged.surface) {
        entries = await lookupEntries(merged.baseForm, reading);
      }

      if (entries.length > 0) {
        const glosses = entries.flatMap((entry) => extractPlainDefinitions(entry.definitions));
        results.push({ token: merged, entries, glosses });
        i += len;
        matched = true;
        break;
      }
    }

    if (!matched) {
      const entries = await lookupToken(current);
      const glosses = entries.flatMap((entry) => extractPlainDefinitions(entry.definitions));
      results.push({ token: current, entries, glosses });
      i += 1;
    }
  }

  return results;
}
