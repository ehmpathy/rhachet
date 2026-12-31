import { MalfunctionError } from 'helpful-errors';
import type { IsoDuration } from 'iso-time';

import { genFileLock } from './genFileLock';

/**
 * .what = do a piece of work while a file's lock is ours, after a wait where a peer has it
 * .why = two that change one fact take turns, for as long as each takes. `withRepoMutex` lapses after five
 *   minutes, and an invocation may last longer
 *
 * .note = never asked for from inside itself: it would wait on itself till the wait is over
 * .note = a wait that runs out is a MalfunctionError that names the lock
 */
export const withFileLock = async <T>(
  input: { path: string; wait: IsoDuration },
  logic: () => Promise<T>,
): Promise<T> => {
  const lock = await genFileLock(input);
  if (!lock)
    return MalfunctionError.throw(
      'a peer has this lock, past the wait for it',
      {
        path: input.path,
        wait: input.wait,
        hint: 'try again once that peer is done: `fuser <path>` names it',
      },
    );
  try {
    return await logic();
  } finally {
    await lock.letGo();
  }
};
