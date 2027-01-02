import { ConstraintError } from 'helpful-errors';

import { withRoleViewLock } from '@src/domain.operations/role/withRoleViewLock';

/**
 * .what = the last confirm this process asked for, over or not
 * .note = deliberate mutation: each confirm waits for the one before it, and is then the last
 */
let confirmPrior: Promise<unknown> = Promise.resolve();

/**
 * .what = run a lock-free read of a modded view, and where it refuses, read it again under the
 *         role view lock
 * .why = a render swaps a kind dir by two renames under the role view lock, so a read between
 *        them refuses; the confirm re-reads under that same lock
 *
 * .note = a clean read takes no lock and writes no lock key, so the common boot pays naught
 * .note = only a ConstraintError (a stale view, or a refusal the render recorded) is confirmed;
 *   a malfunction propagates as thrown
 * .note = the lock is not reentrant: a caller that holds it reads the view directly, never via
 *   this wrapper
 * .note = cwd null names a dir outside the repo's role dirs, which no mod can reach; the read
 *   runs once
 * .note = a boot and a stop read many roles at once. their confirms take turns in here first, so
 *   that whoever this process meets at the lock is another process, as the wait notice says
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
    const confirm = (): Promise<T> =>
      withRoleViewLock({ cwd }, async () => read());
    const confirmed = confirmPrior.then(confirm, confirm);
    confirmPrior = confirmed;
    return confirmed;
  }
};
