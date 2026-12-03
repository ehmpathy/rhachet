import { ConstraintError } from 'helpful-errors';
import type { IsoTimeStamp } from 'iso-time';

import type { ContextBrainAuthAccount } from '@src/domain.operations/brain/auth/account/genContextBrainAuthAccount';
import { getAllBrainAuthScopesNearestFirst } from '@src/domain.operations/brain/auth/account/holder/getAllBrainAuthScopesNearestFirst';
import { getOneBrainAuthHolderNearest } from '@src/domain.operations/brain/auth/account/holder/getOneBrainAuthHolderNearest';
import { getOneBrainAuthAccountRecord } from '@src/domain.operations/brain/auth/account/record/getOneBrainAuthAccountRecord';
import { asBrainAuthSlotUnlockHint } from '@src/domain.operations/brain/auth/account/slot/asBrainAuthSlotUnlockHint';
import { getAllBrainAuthEnvOutrankers } from '@src/domain.operations/brain/auth/getAllBrainAuthEnvOutrankers';

/**
 * .what = the token a clone spawns on: the `--auth` account's parked token when one is named, else
 *   the nearest holder's along clone → tree → repo → grove, else none
 * .why = case=4, case=14 — a spawn reads the nearest holder; `--auth <email>` puts one spawn on an
 *   account with no holder written
 * .note = an override refuses BEFORE the spawn when its account is not parked, lapsed, or revoked,
 *   and never falls back to a holder (case=14 [t2]); the revoke needs one profile read, which only
 *   an override pays, and only a `dead` reply refuses, so a busy provider never blocks a spawn
 * .note = an override also refuses when the caller env holds a credential that outranks it: the
 *   clone would run on that, not on the account the human named
 * .note = the holder path makes no provider call and refuses naught: the caller env's credential
 *   wins over a holder at spawn (`asBrainCliSpawnEnv`), and `get` shows the state of each holder
 */
export const getOneBrainAuthTokenForSpawn = async (
  input: {
    owner: string | null;
    home: string;
    brain: string;
    cwd: string;
    cloneRefs: string[];
    authEmail: string | null;
    env: NodeJS.ProcessEnv;
    now: IsoTimeStamp;
  },
  context: Pick<ContextBrainAuthAccount, 'getSlotToken' | 'getProfile'>,
): Promise<{ token: string; email: string } | null> => {
  // no override: the nearest holder, if any
  if (!input.authEmail) {
    const holder = getOneBrainAuthHolderNearest({
      home: input.home,
      brain: input.brain,
      scopes: getAllBrainAuthScopesNearestFirst({
        cwd: input.cwd,
        cloneRefs: input.cloneRefs,
      }),
    });
    return holder ? { token: holder.token, email: holder.email } : null;
  }
  const email = input.authEmail;
  const hint = `rhx brains auth set --account ${email}`;

  // a caller env credential would outrank the override
  const outrankers = getAllBrainAuthEnvOutrankers({ env: input.env });
  if (outrankers.length)
    throw new ConstraintError(`${email} cannot be spawned on (outranked)`, {
      outrankers,
      hint: `unset ${outrankers.join(', ')} first; it outranks --auth`,
    });

  // the override's account must be parked and open; a shut slot names the unlock, never the set
  const slot = await context.getSlotToken({ owner: input.owner, email });
  if (slot.status !== 'granted')
    throw new ConstraintError(
      `${email} cannot be spawned on (${slot.status === 'absent' ? 'not parked' : slot.status})`,
      {
        hint:
          slot.status === 'absent'
            ? hint
            : (slot.fix ?? asBrainAuthSlotUnlockHint({ owner: input.owner })),
      },
    );

  // a lapsed token is refused by its lapse date
  const record = getOneBrainAuthAccountRecord({
    home: input.home,
    brain: input.brain,
    email,
  });
  if (record && record.lapsesAt <= input.now)
    throw new ConstraintError(`${email} cannot be spawned on (lapsed)`, {
      lapsedAt: record.lapsesAt,
      hint,
    });

  // a revoked token is refused by the provider's own answer
  const profile = await context.getProfile({ accessToken: slot.token });
  if (profile.status === 'dead')
    throw new ConstraintError(`${email} cannot be spawned on (revoked)`, {
      hint,
    });
  return { token: slot.token, email };
};
