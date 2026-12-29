import { describe, expect, it } from 'vitest';
import { buildFuriganaSegments } from '../../utils/ui/furigana';

describe('buildFuriganaSegments', () => {
  it('builds ruby segment for pure kanji words', () => {
    expect(buildFuriganaSegments('冬至', 'とうじ')).toEqual([
      { text: '冬至', reading: 'とうじ' },
    ]);
  });

  it('strips matching leading and trailing kana for okurigana/prefixes', () => {
    expect(buildFuriganaSegments('お風呂', 'おふろ')).toEqual([
      { text: 'お' },
      { text: '風呂', reading: 'ふろ' },
    ]);
    expect(buildFuriganaSegments('食べる', 'たべる')).toEqual([
      { text: '食', reading: 'た' },
      { text: 'べる' },
    ]);
  });

  it('returns plain text without ruby when no kanji or reading is present', () => {
    expect(buildFuriganaSegments('リラックス', 'りらっくす')).toEqual([
      { text: 'リラックス' },
    ]);
    expect(buildFuriganaSegments('冬至')).toEqual([{ text: '冬至' }]);
  });
});
