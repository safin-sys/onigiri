import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearDictionary,
  getDictionaryDB,
  getDictionaryMeta,
  insertDictionaryBatch,
  lookupEntries,
  setDictionaryMeta,
} from '../utils/dictionary/db';

describe('dictionary db', () => {
  beforeEach(async () => {
    await clearDictionary();
  });

  it('creates meta and terms stores with expected indexes', async () => {
    const db = await getDictionaryDB();
    expect(db.objectStoreNames.contains('meta')).toBe(true);
    expect(db.objectStoreNames.contains('terms')).toBe(true);

    const tx = db.transaction('terms', 'readonly');
    expect(tx.store.indexNames.contains('by-term')).toBe(true);
    expect(tx.store.indexNames.contains('by-reading')).toBe(true);
    await tx.done;
  });

  it('stores, reads, and clears dictionary metadata', async () => {
    expect(await getDictionaryMeta()).toBeUndefined();

    await setDictionaryMeta({
      id: 'jitendex',
      title: 'Jitendex',
      revision: '2026-12-27',
      entriesCount: 10,
      importedAt: 123456,
    });

    expect(await getDictionaryMeta()).toEqual({
      id: 'jitendex',
      title: 'Jitendex',
      revision: '2026-12-27',
      entriesCount: 10,
      importedAt: 123456,
    });

    await clearDictionary();
    expect(await getDictionaryMeta()).toBeUndefined();
  });

  it('handles empty batches and sorts term matches by score descending', async () => {
    await insertDictionaryBatch([]);
    await insertDictionaryBatch([
      {
        term: '橋',
        reading: 'はし',
        definitionTags: ['n'],
        rules: [],
        score: 10,
        definitions: ['bridge'],
        sequence: 1,
        termTags: [],
      },
      {
        term: '橋',
        reading: 'きょう',
        definitionTags: ['n'],
        rules: [],
        score: 50,
        definitions: ['bridge (alternate)'],
        sequence: 2,
        termTags: [],
      },
      {
        term: 'ゆず',
        reading: 'ゆず',
        definitionTags: ['n'],
        rules: [],
        score: 30,
        definitions: ['yuzu'],
        sequence: 3,
        termTags: [],
      },
    ]);

    const allMatches = await lookupEntries('橋');
    expect(allMatches.map((e) => e.score)).toEqual([50, 10]);

    const readingFiltered = await lookupEntries('橋', 'はし');
    expect(readingFiltered).toHaveLength(1);
    expect(readingFiltered[0]?.definitions).toEqual(['bridge']);

    const fallbackToTerm = await lookupEntries('橋', 'unknown');
    expect(fallbackToTerm).toHaveLength(2);

    const byReadingOnly = await lookupEntries('柚子', 'ゆず');
    expect(byReadingOnly).toHaveLength(1);
    expect(byReadingOnly[0]?.term).toBe('ゆず');
  });

  it('preserves previously inserted entries across multiple batches', async () => {
    await insertDictionaryBatch([
      {
        term: '橋',
        reading: 'はし',
        definitionTags: ['n'],
        rules: [],
        score: 10,
        definitions: ['bridge'],
        sequence: 1,
        termTags: [],
      },
      {
        term: '冬至',
        reading: 'とうじ',
        definitionTags: ['n'],
        rules: [],
        score: 20,
        definitions: ['winter solstice'],
        sequence: 2,
        termTags: [],
      },
    ]);

    await insertDictionaryBatch([
      {
        term: '橋',
        reading: 'きょう',
        definitionTags: ['n'],
        rules: [],
        score: 30,
        definitions: ['bridge (alternate)'],
        sequence: 3,
        termTags: [],
      },
      {
        term: '風呂',
        reading: 'ふろ',
        definitionTags: ['n'],
        rules: [],
        score: 40,
        definitions: ['bath'],
        sequence: 4,
        termTags: [],
      },
    ]);

    const hashis = await lookupEntries('橋');
    expect(hashis).toHaveLength(2);
    expect(hashis.map((e) => e.definitions[0])).toEqual(['bridge (alternate)', 'bridge']);

    const touji = await lookupEntries('冬至');
    expect(touji).toHaveLength(1);
    expect(touji[0]?.definitions).toEqual(['winter solstice']);

    const furo = await lookupEntries('風呂');
    expect(furo).toHaveLength(1);
    expect(furo[0]?.definitions).toEqual(['bath']);
  });
});
