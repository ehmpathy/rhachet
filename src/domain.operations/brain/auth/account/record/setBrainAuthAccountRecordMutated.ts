import type { BrainAuthAccountRecord } from '@src/domain.objects/BrainAuthAccountRecord';
import { withHostMutex } from '@src/infra/lock/withHostMutex';

import { getOneBrainAuthAccountRecord } from './getOneBrainAuthAccountRecord';
import { getOneBrainAuthAccountRecordPath } from './getOneBrainAuthAccountRecordPath';
import { setBrainAuthAccountRecord } from './setBrainAuthAccountRecord';

/**
 * .what = rewrite one account's record under the host mutex: re-read, mutate, write
 * .why = `set` writes who the account is and `get` keeps its last week; both are a read-modify-write
 *   of one file, and a peer between the read and the write would lose the other's field. the read
 *   moves under the lock, and the mutation applies to that read (r7)
 * .note = `mutate` returns null when no write is owed (e.g. no record to keep a week on)
 * .note = NOT reentrant (withHostMutex): never call it from within a held mutex on the same record
 */
export const setBrainAuthAccountRecordMutated = async (input: {
  home: string;
  brain: string;
  email: string;
  mutate: (input: {
    prior: BrainAuthAccountRecord | null;
  }) => BrainAuthAccountRecord | null;
}): Promise<BrainAuthAccountRecord | null> =>
  withHostMutex(
    {
      home: input.home,
      path: getOneBrainAuthAccountRecordPath({
        home: input.home,
        brain: input.brain,
        email: input.email,
      }),
    },
    async () => {
      // re-read within the hold, so the mutation rests on the latest write of any peer
      const prior = getOneBrainAuthAccountRecord({
        home: input.home,
        brain: input.brain,
        email: input.email,
      });

      // write what the mutation asks, or naught
      const next = input.mutate({ prior });
      if (!next) return prior;
      setBrainAuthAccountRecord({ home: input.home, record: next });
      return next;
    },
  );
