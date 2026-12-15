import { ConstraintError } from 'helpful-errors';

import { withRoleViewLock } from '@src/domain.operations/role/withRoleViewLock';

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
 * .note = confirms of one repo in one process take turns before they reach the lock: a boot
 *   renders its roles at once, so two refused reads would otherwise contend for the lock, and
 *   the loser would print a wait notice that names another rhx process where none exists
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
    return withConfirmInTurn({ cwd }, () =>
      withRoleViewLock({ cwd }, async () => read()),
    );
  }
};

/**
 * .what = the last confirm queued per repo in this process
 * .note = deliberate mutation — a process-wide queue tail; each entry holds one settled promise
 */
const confirmTailByCwd = new Map<string, Promise<void>>();

/**
 * .what = run a confirm once every prior confirm of the same repo in this process has settled
 * .why = the lock serializes processes; this serializes the callers of one process, so they
 *   never meet on the lock as if they were peers
 */
const withConfirmInTurn = <T>(
  input: { cwd: string },
  logic: () => Promise<T>,
): Promise<T> => {
  const prior = confirmTailByCwd.get(input.cwd);
  const run = prior ? prior.then(logic) : logic();
  confirmTailByCwd.set(
    input.cwd,
    run.then(
      () => undefined,
      () => undefined,
    ),
  );
  return run;
};
