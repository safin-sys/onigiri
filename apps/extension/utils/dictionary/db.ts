import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { DictionaryEntry, DictionaryMeta } from './types';

interface OnigiriDictionaryDB extends DBSchema {
  meta: {
    key: 'jitendex';
    value: DictionaryMeta;
  };
  terms: {
    key: number;
    value: DictionaryEntry;
    indexes: {
      'by-term': string;
      'by-reading': string;
    };
  };
}

const DB_NAME = 'onigiri-dictionary';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<OnigiriDictionaryDB>> | null = null;

/**
 * Opens and caches the IndexedDB connection for the Japanese dictionary.
 */
export function getDictionaryDB(): Promise<IDBPDatabase<OnigiriDictionaryDB>> {
  if (!dbPromise) {
    dbPromise = openDB<OnigiriDictionaryDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('terms')) {
          const store = db.createObjectStore('terms', {
            keyPath: 'id',
            autoIncrement: true,
          });
          store.createIndex('by-term', 'term', { unique: false });
          store.createIndex('by-reading', 'reading', { unique: false });
        }
      },
    });
  }
  return dbPromise;
}

export async function getDictionaryMeta(): Promise<DictionaryMeta | undefined> {
  const db = await getDictionaryDB();
  return db.get('meta', 'jitendex');
}

export async function setDictionaryMeta(meta: DictionaryMeta): Promise<void> {
  const db = await getDictionaryDB();
  await db.put('meta', meta);
}

export async function clearDictionary(): Promise<void> {
  const db = await getDictionaryDB();
  const tx = db.transaction(['terms', 'meta'], 'readwrite');
  await Promise.all([
    tx.objectStore('terms').clear(),
    tx.objectStore('meta').clear(),
    tx.done,
  ]);
}

/**
 * Inserts a batch of dictionary entries in a single IndexedDB transaction.
 */
export async function insertDictionaryBatch(entries: DictionaryEntry[]): Promise<void> {
  if (entries.length === 0) return;
  const db = await getDictionaryDB();
  const tx = db.transaction('terms', 'readwrite');
  const store = tx.objectStore('terms');

  for (const entry of entries) {
    void store.add(entry);
  }

  await tx.done;
}

/**
 * Looks up dictionary entries by exact term (or by reading if no term match exists).
 */
export async function lookupEntries(term: string, reading?: string): Promise<DictionaryEntry[]> {
  const db = await getDictionaryDB();
  const tx = db.transaction('terms', 'readonly');

  const byTerm = await tx.store.index('by-term').getAll(term);
  if (byTerm.length > 0) {
    if (!reading) {
      return byTerm.sort((a, b) => b.score - a.score);
    }

    const readingMatches = byTerm.filter(
      (entry) => entry.reading === reading || entry.reading === '' || entry.term === reading,
    );
    const matches = readingMatches.length > 0 ? readingMatches : byTerm;
    return matches.sort((a, b) => b.score - a.score);
  }

  if (reading) {
    const byReading = await tx.store.index('by-reading').getAll(reading);
    return byReading.sort((a, b) => b.score - a.score);
  }

  return [];
}
