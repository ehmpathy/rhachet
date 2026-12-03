import { addDuration, type IsoTimeStamp } from 'iso-time';

import { asClaudeOauthScopes } from './asClaudeOauthScopes';

/**
 * .what = the year-long token a claude mint reply carries, or null when the reply drifted
 * .why = the exchange and the cast are two jobs; the cast is pure, so it is tested apart from the wire
 * .note = any refresh token in the reply is dropped here: rhachet never rotates (S9), so it keeps
 *   naught it would have to refresh
 * .note = a reply with no `expires_in` is drift: the lapse date is what `get` shows, and is never guessed
 */
export const asClaudeTokenFromMintReply = (input: {
  json: unknown;
  now: IsoTimeStamp;
}): { token: string; lapsesAt: IsoTimeStamp; scopes: string[] } | null => {
  // external json: each field is narrowed below, a null body reads as drift
  const json = (input.json ?? {}) as {
    access_token?: unknown;
    expires_in?: unknown;
    scope?: unknown;
  };

  // a reply that lacks the token or its lifetime is drift
  if (typeof json.access_token !== 'string') return null;
  if (typeof json.expires_in !== 'number') return null;

  // the token, its lapse date, and its scopes
  return {
    token: json.access_token,
    lapsesAt: addDuration(input.now, { seconds: json.expires_in }),
    scopes: asClaudeOauthScopes({ scope: json.scope }),
  };
};
