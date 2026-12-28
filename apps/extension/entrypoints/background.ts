import { ensureJitendexImported } from '../utils/dictionary/jitendex';
import { handleLookupText } from '../utils/lookup/lookup';
import { isLookupRequest } from '../utils/lookup/messaging';

export default defineBackground(() => {
  const dictionaryUrl = browser.runtime.getURL('/jitendex-yomitan.zip');

  // Warm up dictionary import on background startup so first lookup is fast.
  void ensureJitendexImported(dictionaryUrl).catch((err) => {
    console.error('Failed to pre-import Jitendex dictionary:', err);
  });

  browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!isLookupRequest(message)) return undefined;

    void handleLookupText(message.text, dictionaryUrl).then(sendResponse);
    return true;
  });
});
