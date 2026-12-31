import { ConstraintError } from 'helpful-errors';

import type { CloneExchangeIntakeRecord } from '@src/domain.objects/CloneExchangeIntakeRecord';

import { getOneCloneExchangeIntakeCursorPath } from './getOneCloneExchangeIntakeCursorPath';
import { getOneCloneExchangeIntakeRecordLast } from './getOneCloneExchangeIntakeRecordLast';
import { setCloneExchangeIntakeCursor } from './setCloneExchangeIntakeCursor';

/** how long a cursor move waits for a peer's move of the same cursor, before it fails loud */
const CURSOR_LOCK_WAIT_MS = 10_000;

/**
 * .what = move a consumer's cursor forward, under that cursor's own lock
 * .why = a move reads the cursor, checks it never goes back, and writes. a stop that absorbs a consumer
 *   and an operator's `clone intake set` can meet at one cursor; unlocked, the later write would discard
 *   the earlier, or move the cursor back past the guard the move believes it enforces
 *
 * .note = the records are read inside the lock, through `getRecords`: the cursor the move reads and the
 *   records it compares against then belong to one instant, so the backward guard never meets a stale list
 * .note = `through` null means the last record the intake keeps
 * .note = one lock per cursor file, apart from the stop's lock on the whole intake: a consumer that runs
 *   `clone intake set` from inside its own stop takes this lock, never the stop's
 */
export const setCloneExchangeIntakeCursorUnderLock = async (input: {
  repoPath: string;
  intakeDir: string;
  consumer: string;
  through: string | null;
  getRecords: () => CloneExchangeIntakeRecord[];
  isBackwardTolerated: boolean;
}): Promise<{
  was: string | null;
  now: string;
  absorbed: number;
  records: CloneExchangeIntakeRecord[];
}> => {
  const { withRepoMutex } = await import('@src/infra/lock/withRepoMutex');
  return withRepoMutex(
    {
      repoPath: input.repoPath,
      path: getOneCloneExchangeIntakeCursorPath({
        intakeDir: input.intakeDir,
        consumer: input.consumer,
      }),
      waitMs: CURSOR_LOCK_WAIT_MS,
    },
    async () => {
      // the records, and the id to move through: given, else the last record
      const records = input.getRecords();
      const through =
        input.through ?? getOneCloneExchangeIntakeRecordLast({ records })?.id;
      if (!through)
        throw new ConstraintError('the intake keeps no record yet', {
          consumer: input.consumer,
          intakeDir: input.intakeDir,
          hint: "a record lands at the clone's next stop after a human turn; see the intake with `rhx clone intake get`",
        });

      const moved = setCloneExchangeIntakeCursor({
        intakeDir: input.intakeDir,
        consumer: input.consumer,
        through,
        records,
        isBackwardTolerated: input.isBackwardTolerated,
      });
      return { ...moved, records };
    },
  );
};
