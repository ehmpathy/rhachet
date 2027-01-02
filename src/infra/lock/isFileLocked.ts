import { MalfunctionError } from 'helpful-errors';

import { isErrnoEnoent } from '@src/infra/filesystem/isErrnoEnoent';

import { spawnSync } from 'node:child_process';
import { closeSync, openSync } from 'node:fs';
import { FLOCK_CODE_PEER_HAS_IT } from './constants';

/**
 * .what = has a peer the kernel's lock on this very file? a file that isn't there has none
 * .why = whoever has a lock on a file of its own is alive, so this is how one asks after it
 *
 * .note = the file is opened here and never made, as `flock <path>` would: one that vanished stays so
 */
export const isFileLocked = (input: { path: string }): boolean => {
  const file = ((): number | null => {
    try {
      return openSync(input.path, 'r');
    } catch (error) {
      if (isErrnoEnoent(error)) return null;
      throw error;
    }
  })();
  if (file === null) return false;
  try {
    const { status, error } = spawnSync(
      'flock',
      [
        '--nonblock',
        '--conflict-exit-code',
        String(FLOCK_CODE_PEER_HAS_IT),
        '3',
      ],
      { stdio: ['ignore', 'ignore', 'ignore', file] },
    );
    if (status === 0) return false;
    if (status === FLOCK_CODE_PEER_HAS_IT) return true;
    return MalfunctionError.throw('a file could not be asked for its lock', {
      path: input.path,
      status,
      hint: 'see that `flock`, of util-linux, is on this PATH',
      cause: error,
    });
  } finally {
    // the lock is on what was opened, so it goes with this
    closeSync(file);
  }
};
