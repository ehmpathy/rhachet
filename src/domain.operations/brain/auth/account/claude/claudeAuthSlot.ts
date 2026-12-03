const CLAUDE_AUTH_SLOT_ORG = '@all';
const CLAUDE_AUTH_SLOT_ENV = 'all';
const CLAUDE_AUTH_SLOT_KEY = 'BRAINS_AUTH__OF__CLAUDE_CODE_OAUTH_TOKEN';

/**
 * .what = where a claude account's year-long token is parked in the keyrack
 * .why = one key name, one copy per account at reach = the account's email, so every verb reads
 *   one list of the accounts rhachet holds
 * .note = machine-wide (`@all`, env `all`): an account belongs to the box, never to one repo or env
 * .note = owner null is the caller's own keyrack (F26): an account a human hands over is the
 *   human's; `--owner` names another
 * .note = the slug is derived from org, env and key, so the three never drift apart
 */
export const CLAUDE_AUTH_SLOT = {
  owner: null,
  slug: `${CLAUDE_AUTH_SLOT_ORG}.${CLAUDE_AUTH_SLOT_ENV}.${CLAUDE_AUTH_SLOT_KEY}`,
  key: CLAUDE_AUTH_SLOT_KEY,
  org: CLAUDE_AUTH_SLOT_ORG,
  env: CLAUDE_AUTH_SLOT_ENV,
  vault: 'os.secure',
  mech: 'PERMANENT_VIA_REPLICA',
} as const;
