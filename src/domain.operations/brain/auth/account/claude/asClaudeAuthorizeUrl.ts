import { CLAUDE_OAUTH } from './claudeOauth';

/**
 * .what = the claude authorize url a human approves, for rhachet's own year-long mint
 * .why = the url is pure (redirect, pkce challenge, state); built apart from the listener and the
 *   exchange, so its shape is tested with no wire
 * .note = scope `user:inference user:profile` (S12): the profile scope opens the usage, gift and
 *   profile reads. the one-year expiry rides on the exchange, not here
 */
export const asClaudeAuthorizeUrl = (input: {
  redirectUri: string;
  challenge: string;
  state: string;
}): string => {
  const params = new URLSearchParams({
    code: 'true',
    client_id: CLAUDE_OAUTH.clientId,
    response_type: 'code',
    redirect_uri: input.redirectUri,
    scope: CLAUDE_OAUTH.scope,
    code_challenge: input.challenge,
    code_challenge_method: 'S256',
    state: input.state,
  });
  return new URL(
    `${CLAUDE_OAUTH.url.authorize}?${params.toString()}`,
  ).toString();
};
