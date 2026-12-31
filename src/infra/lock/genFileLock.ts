import { MalfunctionError } from 'helpful-errors';
import { type IsoDuration, toMilliseconds } from 'iso-time';

import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { FLOCK_CODE_PEER_HAS_IT } from './constants';

/**
 * .what = a lock that is ours, till it is let go or this process ends
 */
export interface FileLock {
  letGo: () => Promise<void>;
}

/**
 * .what = take the kernel's own lock on a file, by `flock(1)`; null where a peer has it till the wait is over
 * .why = node has no call for it. a child has the lock for as long as its stdin is open, which is a pipe
 *   from us: so the kernel frees it as we end, a `kill -9` too, with no lease that lapses under a long
 *   piece of work and none that a dead owner leaves behind
 *
 * .note = the file is a name for the lock and no more: its content is no one's, and it is never the data
 *   that is guarded, since a file written whole takes the place of the one a peer has locked
 * .note = that child is in a session of its own, so a ctrl-c that this process heeds, and cleans up after,
 *   doesn't free the lock ahead of it
 * .note = `wait: null` only tries
 */
export const genFileLock = async (input: {
  path: string;
  wait: IsoDuration | null;
}): Promise<FileLock | null> => {
  mkdirSync(dirname(input.path), { recursive: true, mode: 0o700 });
  const wait =
    input.wait === null
      ? ['--nonblock']
      : ['--timeout', String(toMilliseconds(input.wait) / 1000)];
  const child = spawn(
    'flock',
    [
      ...wait,
      '--conflict-exit-code',
      String(FLOCK_CODE_PEER_HAS_IT),
      input.path,
      'sh',
      '-c',
      'echo ours; exec cat > /dev/null',
    ],
    { stdio: ['pipe', 'pipe', 'pipe'], detached: true },
  );
  const stderr: Buffer[] = [];
  child.stderr.on('data', (part: Buffer) => stderr.push(part));

  // asked for before it can happen, so it is known however late someone awaits it
  const over = new Promise<number | null>((done, fail) => {
    child.once('error', fail);
    child.once('close', (code) => done(code));
  });
  const ours = new Promise<'ours'>((done) =>
    child.stdout.once('data', () => done('ours')),
  );
  const first = await Promise.race([ours, over]).catch((error: unknown) =>
    MalfunctionError.throw('a file lock needs `flock`, and it did not start', {
      path: input.path,
      hint: 'it is part of util-linux, which each stock ubuntu has: see that `flock` is on this PATH',
      cause: error instanceof Error ? error : undefined,
    }),
  );
  if (first === 'ours')
    return {
      letGo: async () => {
        child.stdin.end();
        await over;
      },
    };
  if (first === FLOCK_CODE_PEER_HAS_IT) return null;
  return MalfunctionError.throw('a file could not be locked', {
    path: input.path,
    code: first,
    hint: 'see that this path can be written, and that its disk takes locks',
    stderr: Buffer.concat(stderr).toString('utf8').trim(),
  });
};
