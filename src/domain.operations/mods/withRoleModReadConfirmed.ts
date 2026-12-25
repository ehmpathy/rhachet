import { ConstraintError } from 'helpful-errors';

import { withRoleViewLock } from '@src/domain.operations/role/withRoleViewLock';

/**
 * .what = the tail of the confirm queue of each repo, in this process
 * .why = a boot renders its roles at once (`setBrainDirBoot`), so two confirms of one repo can
 *   start in one tick. on the disk key alone, the second meets the first's lock and prints
 *   `another rhx process holds …`, which is false: the owner is this process. a turn in memory
 *   first means the disk key only ever meets a real peer process
 * .note = deliberate mutation — a process-wide queue; each tail is dropped once it is the last
 */
const confirmTailByRepo = new Map<string, Promise<unknown>>();

/**
 * .what = run a lock-free read of a modded view, and where it refuses, read it again under the
 *         role view lock
 * .why = a render swaps a kind dir by two renames under the role view lock, so a read between
 *        them refuses; the confirm re-reads under that same lock
 *
 * .note = a clean read takes no lock and writes no lock key, so the common boot pays naught
 * .note = only a ConstraintError (a stale view, or a refusal the render recorded) is confirmed;
 *   a malfunction propagates as thrown
 * .note = the lock is not reentrant: a caller that owns it reads the view directly, never via
 *   this wrapper
 * .note = confirms of one repo in one process take turns in memory before the lock; the section
 *   is the sync `read` alone, so no turn can wait on itself
 * .note = cwd null names a dir outside the repo's role dirs, which no mod can reach; the read
 *   runs once
 */
export const withRoleModReadConfirmed = async <T>(
  input: { cwd: string | null },
  read: () => T,
): Promise<T> => {
  const cwd = input.cwd;
  try {
    return read();
  } catch (error) {
    if (!(error instanceof ConstraintError) || cwd === null) throw error;

    // take a turn behind any confirm of this repo already in flight in this process
    const tailPrior = confirmTailByRepo.get(cwd) ?? Promise.resolve();
    const turn = tailPrior.then(() =>
      withRoleViewLock({ cwd }, async () => read()),
    );
    const tail = turn.catch(() => undefined);
    confirmTailByRepo.set(cwd, tail);

    // drop the tail once no later turn has queued behind it
    try {
      return await turn;
    } finally {
      if (confirmTailByRepo.get(cwd) === tail) confirmTailByRepo.delete(cwd);
    }
  }
};
