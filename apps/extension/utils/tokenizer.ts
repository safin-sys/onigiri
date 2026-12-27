import init, { TokenizerBuilder, type Tokenizer } from 'lindera-wasm-web-ipadic';

export interface JapaneseToken {
  surface: string;
  byteStart: number;
  byteEnd: number;
  wordId: number;
  partOfSpeech: string;
  partOfSpeechSubcategory1?: string;
  partOfSpeechSubcategory2?: string;
  partOfSpeechSubcategory3?: string;
  conjugationForm?: string;
  conjugationType?: string;
  baseForm?: string;
  reading?: string;
  pronunciation?: string;
}

let tokenizerPromise: Promise<Tokenizer> | null = null;

/**
 * Lazily initializes and caches the Lindera IPADIC WASM tokenizer instance.
 */
const getTokenizer = async (): Promise<Tokenizer> => {
  if (!tokenizerPromise) {
    tokenizerPromise = (async () => {
      await init();
      const builder = new TokenizerBuilder();
      builder.setDictionary('embedded://ipadic');
      builder.setMode('normal');
      return builder.build();
    })().catch((err) => {
      tokenizerPromise = null;
      throw err;
    });
  }
  return tokenizerPromise;
}

/**
 * Tokenizes Japanese text into morphological tokens using Lindera (IPADIC).
 */
export const tokenizeJapanese = async (text: string): Promise<JapaneseToken[]> => {
  const tokenizer = await getTokenizer();
  return tokenizer.tokenize(text) as JapaneseToken[];
}
