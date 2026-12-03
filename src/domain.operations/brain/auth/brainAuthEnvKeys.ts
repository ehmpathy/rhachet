/**
 * .what = the env keys through which claude-code takes a credential on its own
 * .why = each one authenticates a clone by itself; a key set to '' counts as absent, since
 *   claude-code skips an empty value
 * .note = the one list the outranker read and the spawn both read
 */
export const BRAIN_AUTH_ENV_KEYS = [
  'CLAUDE_CODE_OAUTH_TOKEN',
  'ANTHROPIC_API_KEY',
  'ANTHROPIC_AUTH_TOKEN',
] as const;

/**
 * .what = the env key a spawn sets beside the token it placed: the token's fingerprint
 * .why = a `CLAUDE_CODE_OAUTH_TOKEN` rhachet placed must not read as an outranker, or a `use` run
 *   from inside a clone, and a clone spawned from a clone, would be blocked by their own token
 */
export const BRAIN_AUTH_PLACED_ENV_KEY = 'RHACHET_BRAINS_AUTH_PLACED';
