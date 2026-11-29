import { isErrnoEexist } from '@src/infra/filesystem/isErrnoEexist';
import { isErrnoEnoent } from '@src/infra/filesystem/isErrnoEnoent';

import {
  linkSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';

/**
 * .what = a lock older than this is a crashed capture's; it is taken over
 */
const LOCK_STALE_MS = 60_000;

/**
 * .what = take the lock of one transcript under an owner token, or false where a live capture
 *   already owns it
 * .why = one capture per transcript at a time, so two Stops never read one span twice
 *
 * .note = `wx` creates the file or fails: one atomic step
 * .note = a stale lock is claimed by a rename to a name only this capture uses; the claim keeps
 *   only the inode it judged stale, so two reclaimers never both win, and a live lock taken in
 *   between goes back to its owner
 */
export const genIntakeLock = (input: {
  lockPath: string;
  token: string;
  nowMs: number;
}): boolean => {
  const take = (): boolean => {
    try {
      writeFileSync(input.lockPath, input.token, { flag: 'wx' });
      return true;
    } catch (error) {
      // a live capture owns the lock
      if (isErrnoEexist(error)) return false;
      throw error;
    }
  };
  if (take()) return true;

  // a lock that vanished since the take is free; a fresh one is live
  const seen = statSync(input.lockPath, { throwIfNoEntry: false });
  if (!seen) return take();
  if (input.nowMs - seen.mtimeMs <= LOCK_STALE_MS) return false;

  // claim the stale lock by rename; a reclaimer that lost the rename finds it gone
  const aside = `${input.lockPath}.${input.token}.stale`;
  try {
    renameSync(input.lockPath, aside);
  } catch (error) {
    if (isErrnoEnoent(error)) return false;
    throw error;
  }

  // a live lock taken since the stat goes back to its owner
  if (statSync(aside).ino !== seen.ino) {
    try {
      linkSync(aside, input.lockPath);
    } catch (error) {
      if (!isErrnoEexist(error)) throw error;
    }
    unlinkSync(aside);
    return false;
  }
  unlinkSync(aside);
  return take();
};
