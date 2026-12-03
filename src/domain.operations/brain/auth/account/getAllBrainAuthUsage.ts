import type { IsoTimeStamp } from 'iso-time';

import type { BrainAuthUsage } from '@src/domain.objects/BrainAuthUsage';
import { asBrainAuthSlotAbsentError } from '@src/domain.operations/brain/auth/account/asBrainAuthSlotAbsentError';
import { asBrainAuthUsagesOrdered } from '@src/domain.operations/brain/auth/account/asBrainAuthUsagesOrdered';
import {
  type ContextBrainAuthAccount,
  genContextBrainAuthAccount,
} from '@src/domain.operations/brain/auth/account/genContextBrainAuthAccount';
import { getAllBrainAuthHolders } from '@src/domain.operations/brain/auth/account/holder/getAllBrainAuthHolders';
import { getAllBrainAuthHoldersOrphaned } from '@src/domain.operations/brain/auth/account/holder/getAllBrainAuthHoldersOrphaned';
import { getAllBrainAuthEnvOutrankers } from '@src/domain.operations/brain/auth/getAllBrainAuthEnvOutrankers';
import { getOneRepoPath } from '@src/infra/host/getOneRepoPath';

import { getOneBrainAuthUsageOfAccount } from './getOneBrainAuthUsageOfAccount';

/**
 * .what = the usage of every parked account, or of one, each with the scopes that hold it
 * .why = `brains auth get` (case=2): every window and saved reset per account; `--account <email>`
 *   reads one, for a pool loop that asks about one
 * .note = a read writes no token and no holder (case=9), so two reads never wait on each other, and
 *   the accounts are read at once
 * .note = an account asked for that is not parked refuses with the accounts parked
 */
export const getAllBrainAuthUsage = async (
  input: {
    owner: string | null;
    home: string;
    brain: string;
    account: '@all' | string;
    cwd: string;
    env: NodeJS.ProcessEnv;
    now: IsoTimeStamp;
  },
  context: Pick<
    ContextBrainAuthAccount,
    'getSlotEmails' | 'getSlotToken' | 'getUsageReply'
  > = genContextBrainAuthAccount(),
): Promise<{ usages: BrainAuthUsage[]; keyrack: 'found' | 'absent' }> => {
  // the accounts to read; an owner with no keyrack holds none, and its table names the init (D9)
  const held = await context.getSlotEmails({ owner: input.owner });
  if (input.account !== '@all' && !held?.includes(input.account))
    throw asBrainAuthSlotAbsentError({
      email: input.account,
      owner: input.owner,
      held,
    });
  if (held === null) return { usages: [], keyrack: 'absent' };
  const emails = input.account === '@all' ? held : [input.account];

  // what every row shares: the holders, the copies no spawn will read again, and the env keys
  //   that outrank the grove
  const holders = getAllBrainAuthHolders({
    home: input.home,
    brain: input.brain,
  });
  const orphans = await getAllBrainAuthHoldersOrphaned({
    holders,
    repoPath: getOneRepoPath({ from: input.cwd }),
  });
  const outrankers = getAllBrainAuthEnvOutrankers({ env: input.env });

  // read each account, then order the rows
  const usages = await Promise.all(
    emails.map((email) =>
      getOneBrainAuthUsageOfAccount(
        {
          owner: input.owner,
          home: input.home,
          brain: input.brain,
          email,
          holders,
          orphans,
          outrankers,
          now: input.now,
        },
        context,
      ),
    ),
  );
  return { usages: asBrainAuthUsagesOrdered({ usages }), keyrack: 'found' };
};
