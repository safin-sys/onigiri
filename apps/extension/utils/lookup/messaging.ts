export const LOOKUP_MESSAGE_TYPE = 'onigiri:lookup' as const;

export interface LookupRequest {
  type: typeof LOOKUP_MESSAGE_TYPE;
  text: string;
}

export interface LookupWordResult {
  surface: string;
  baseForm?: string;
  reading?: string;
  glosses: string[];
}

export interface LookupSuccessResponse {
  ok: true;
  query: string;
  results: LookupWordResult[];
}

export interface LookupErrorResponse {
  ok: false;
  query: string;
  error: string;
}

export type LookupResponse = LookupSuccessResponse | LookupErrorResponse;

/**
 * Type guard for lookup requests sent from content scripts to the background script.
 */
export function isLookupRequest(message: unknown): message is LookupRequest {
  if (!message || typeof message !== 'object') return false;
  const record = message as Record<string, unknown>;
  return record.type === LOOKUP_MESSAGE_TYPE && typeof record.text === 'string';
}
