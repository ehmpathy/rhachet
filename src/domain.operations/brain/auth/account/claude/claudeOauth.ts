/**
 * .what = the claude oauth contract rhachet speaks: endpoints, client id, scopes, the pinned user agent
 * .why = one home for the provider's constants, so a drift is fixed in one place
 * .note = the token endpoint rejects a client it does not know, so the user agent matters: it
 *   pins the claude-code version the contract was measured against, and drifts with it
 * .note = the mint asks for `user:inference user:profile` with a one-year expiry (S12, F31): the
 *   profile scope opens the usage, gift and profile reads a stock `setup-token` cannot. measured in
 *   `spike/setup-token/readme.md`
 */
export const CLAUDE_OAUTH = {
  clientId: '9d1c250a-e61b-44d9-88ed-5944d1962f5e',
  userAgent: 'claude-cli/2.1.280 (external, cli)',
  betaHeader: 'oauth-2025-04-20',
  scope: 'user:inference user:profile',
  tokenLifetimeSeconds: 31_536_000,
  url: {
    authorize: 'https://claude.ai/oauth/authorize',
    approved: 'https://platform.claude.com/oauth/code/success?app=claude-code',
    token: 'https://platform.claude.com/v1/oauth/token',
    profile: 'https://api.anthropic.com/api/oauth/profile',
    usage: 'https://api.anthropic.com/api/oauth/usage?cedar_ember=1&at_wall=1',
  },
  timeoutMs: 15_000,
  approvalTimeoutMs: 10 * 60 * 1000,
} as const;
