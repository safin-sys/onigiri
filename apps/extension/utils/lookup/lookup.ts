import {
  ensureJitendexImported,
  katakanaToHiragana,
  tokenizeAndLookup,
} from '../dictionary/jitendex';
import type { TokenWithDefinitions } from '../dictionary/types';
import type { LookupResponse, LookupWordResult } from './messaging';

function formatTokenResult(item: TokenWithDefinitions): LookupWordResult {
  const { token, entries, glosses } = item;
  const baseForm = token.baseForm && token.baseForm !== '*' ? token.baseForm : undefined;
  const tokenReading = token.reading ? katakanaToHiragana(token.reading) : undefined;
  const entryReading = entries[0]?.reading?.trim() || undefined;

  return {
    surface: token.surface,
    baseForm,
    reading: entryReading ?? tokenReading,
    glosses: [...new Set(glosses)],
  };
}

/**
 * Ensures the dictionary is loaded, tokenizes `text`, and returns normalized lookup results.
 */
export async function handleLookupText(
  text: string,
  dictionaryUrl: string,
): Promise<LookupResponse> {
  const query = text.trim();
  if (!query) {
    return { ok: true, query: '', results: [] };
  }

  try {
    await ensureJitendexImported(dictionaryUrl);
    const tokenResults = await tokenizeAndLookup(query);
    const results = tokenResults
      .filter((item) => item.token.surface.trim().length > 0)
      .map(formatTokenResult);

    return { ok: true, query, results };
  } catch (err) {
    return {
      ok: false,
      query,
      error: err instanceof Error ? err.message : 'Dictionary lookup failed',
    };
  }
}
