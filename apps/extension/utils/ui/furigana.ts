export interface FuriganaSegment {
  text: string;
  reading?: string;
}

const KANJI_REGEX = /[\u3400-\u4DBF\u4E00-\u9FFF々]/;
const KANA_ONLY_REGEX = /^[\u3040-\u309F\u30A0-\u30FFー]+$/;

/**
 * Splits a surface word and its hiragana reading into ruby/plain segments
 * by trimming matching leading and trailing kana (e.g. `お` + `風呂` -> `ふろ`).
 */
export function buildFuriganaSegments(surface: string, reading?: string): FuriganaSegment[] {
  if (!surface) return [];
  if (!reading || reading === surface || !KANJI_REGEX.test(surface)) {
    return [{ text: surface }];
  }

  const surfaceChars = [...surface];
  const readingChars = [...reading];

  let prefixLen = 0;
  while (
    prefixLen < surfaceChars.length &&
    prefixLen < readingChars.length &&
    surfaceChars[prefixLen] === readingChars[prefixLen] &&
    KANA_ONLY_REGEX.test(surfaceChars[prefixLen]!)
  ) {
    prefixLen += 1;
  }

  let suffixLen = 0;
  while (
    suffixLen < surfaceChars.length - prefixLen &&
    suffixLen < readingChars.length - prefixLen &&
    surfaceChars[surfaceChars.length - 1 - suffixLen] ===
      readingChars[readingChars.length - 1 - suffixLen] &&
    KANA_ONLY_REGEX.test(surfaceChars[surfaceChars.length - 1 - suffixLen]!)
  ) {
    suffixLen += 1;
  }

  const segments: FuriganaSegment[] = [];
  if (prefixLen > 0) {
    segments.push({ text: surfaceChars.slice(0, prefixLen).join('') });
  }

  const coreText = surfaceChars.slice(prefixLen, surfaceChars.length - suffixLen).join('');
  const coreReading = readingChars.slice(prefixLen, readingChars.length - suffixLen).join('');
  if (coreText) {
    segments.push({
      text: coreText,
      reading: coreReading && coreReading !== coreText ? coreReading : undefined,
    });
  }

  if (suffixLen > 0) {
    segments.push({ text: surfaceChars.slice(surfaceChars.length - suffixLen).join('') });
  }

  return segments.length > 0 ? segments : [{ text: surface, reading }];
}
