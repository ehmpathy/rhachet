/**
 * .what = the outcome of one claude oauth call, read from its http status
 * .why = `get` shows each account's status (case=5, case=11); one table decides it for every call
 */
export type ClaudeReplyStatus =
  | 'ok'
  | 'dead'
  | 'rate-limited'
  | 'unreadable'
  | 'lacks-scope';

/**
 * .what = classify a claude oauth http status
 * .why = a mint and a read fail in different ways: a mint refused (4xx) means the code or token
 *   sent no longer opens the account; a read refused with 401 means the token is revoked or lapsed;
 *   a read refused with 403 means the token opens the account but lacks the scope this read needs
 * .note
 *   - 200 → ok
 *   - 429 → rate-limited, on either call
 *   - 5xx, or a 3xx (redirects are never followed) → unreadable; a retry may help
 *   - mint, any other status → dead
 *   - read, 401 → dead; 403 → lacks-scope (case=9 [t3]: a token with no `user:profile`); any other
 *     status → unreadable
 */
export const asClaudeReplyStatus = (input: {
  call: 'mint' | 'read';
  httpStatus: number;
}): ClaudeReplyStatus => {
  // a success
  if (input.httpStatus === 200) return 'ok';

  // a throttle, which a later attempt clears
  if (input.httpStatus === 429) return 'rate-limited';

  // a fault upstream, or a redirect we refuse to follow
  if (
    input.httpStatus >= 500 ||
    (input.httpStatus >= 300 && input.httpStatus < 400)
  )
    return 'unreadable';

  // a mint refused: the refresh token no longer opens the account
  if (input.call === 'mint') return 'dead';

  // a read refused for its credential, or for the scope its credential lacks
  if (input.httpStatus === 401) return 'dead';
  if (input.httpStatus === 403) return 'lacks-scope';
  return 'unreadable';
};
