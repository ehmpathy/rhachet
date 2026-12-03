import { ConstraintError } from 'helpful-errors';
import { now } from 'iso-time';

import type { BrainSlug } from '@src/domain.objects/BrainSlug';
import { getHomeDir } from '@src/infra/getHomeDir';

/**
 * .what = the token a clone of this brain spawns on: the `--auth` account's, else the nearest
 *   holder's, else null
 * .why = enroll looks it up before any spawn check, so a clone that will run on a placed token is
 *   never refused for, or told about, the box's own login
 * .note = only claude has an auth adapter (F3): another brain reads no holder, and `--auth` on it is
 *   refused rather than dropped
 * .note = the clone refs hold the slug alone: a holder at `@:<serial>` cannot exist for a serial
 *   not yet minted
 * .note = the brain auth graph loads only here, so an enroll pays its cost and no other command
 *   does (rule.require.thinnest-import-path)
 */
export const getOneBrainCliSpawnAuthToken = async (input: {
  brain: BrainSlug;
  cwd: string;
  slug: string | null;
  authEmail: string | null;
}): Promise<string | null> => {
  // `--auth` on a brain with no adapter is refused, never dropped
  if (input.brain !== 'claude' && input.authEmail)
    throw new ConstraintError('--auth needs a brain with an auth adapter', {
      brain: input.brain,
      brainsSupported: 'claude',
      hint: 'drop --auth, or enroll claude',
    });

  // a brain with no adapter reads no holder
  if (input.brain !== 'claude') return null;

  // the override, or the nearest holder
  const { getOneBrainAuthTokenForSpawn } = await import(
    '@src/domain.operations/brain/auth/account/getOneBrainAuthTokenForSpawn'
  );
  const { genContextBrainAuthAccount } = await import(
    '@src/domain.operations/brain/auth/account/genContextBrainAuthAccount'
  );
  const { CLAUDE_AUTH_SLOT } = await import(
    '@src/domain.operations/brain/auth/account/claude/claudeAuthSlot'
  );
  const found = await getOneBrainAuthTokenForSpawn(
    {
      owner: CLAUDE_AUTH_SLOT.owner,
      home: getHomeDir(),
      brain: input.brain,
      cwd: input.cwd,
      cloneRefs: input.slug ? [input.slug] : [],
      authEmail: input.authEmail,
      env: process.env,
      now: now(),
    },
    genContextBrainAuthAccount(),
  );
  return found?.token ?? null;
};
