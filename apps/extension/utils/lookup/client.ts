import {
  LOOKUP_MESSAGE_TYPE,
  type LookupRequest,
  type LookupResponse,
} from './messaging';

/**
 * Sends a dictionary lookup request to the background script.
 */
export async function requestLookup(text: string): Promise<LookupResponse | undefined> {
  const request: LookupRequest = {
    type: LOOKUP_MESSAGE_TYPE,
    text,
  };
  return (await browser.runtime.sendMessage(request)) as LookupResponse | undefined;
}
