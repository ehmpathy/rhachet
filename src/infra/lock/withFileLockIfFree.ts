import { genFileLock } from './genFileLock';

/**
 * .what = do a piece of work where a file's lock is free, and else none of it
 * .why = some work is a peer's already where that peer has the lock: a second wake of one entry leaves its
 *   word for the first, and one closes a full ledger part while the other goes on
 *
 * .note = whether it was done comes back beside what it gave, so no caller takes one for the other
 */
export const withFileLockIfFree = async <T>(
  input: { path: string },
  logic: () => Promise<T>,
): Promise<{ lock: 'ours'; output: T } | { lock: 'peer' }> => {
  const lock = await genFileLock({ path: input.path, wait: null });
  if (!lock) return { lock: 'peer' };
  try {
    return { lock: 'ours', output: await logic() };
  } finally {
    await lock.letGo();
  }
};
