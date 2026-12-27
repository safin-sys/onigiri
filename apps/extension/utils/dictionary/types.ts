import type { JapaneseToken } from '../tokenizer';

/**
 * Yomitan v3 `index.json` metadata.
 */
export interface YomitanIndex {
  title: string;
  revision: string;
  format?: number;
  sequenced?: boolean;
  author?: string;
  url?: string;
  description?: string;
}

/**
 * Yomitan v3 `term_bank_*.json` 8-element tuple.
 */
export type YomitanTermTuple = [
  term: string,
  reading: string,
  definitionTags: string | null,
  rules: string,
  score: number,
  definitions: unknown[],
  sequence: number,
  termTags: string,
];

/**
 * Normalized dictionary entry stored in IndexedDB.
 */
export interface DictionaryEntry {
  id?: number;
  term: string;
  reading: string;
  definitionTags: string[];
  rules: string[];
  score: number;
  definitions: unknown[];
  sequence: number;
  termTags: string[];
}

export interface DictionaryMeta {
  id: 'jitendex';
  title: string;
  revision: string;
  entriesCount: number;
  importedAt: number;
}

export interface TokenWithDefinitions {
  token: JapaneseToken;
  entries: DictionaryEntry[];
  glosses: string[];
}
