import { randomBytes } from 'node:crypto';
import {
  closeSync,
  fsyncSync,
  linkSync,
  mkdirSync,
  openSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { isErrnoEexist } from './isErrnoEexist';

/**
 * .what = a file that is on the disk whole, under a name no one looks for yet
 */
export interface FileDurableDraft {
  /**
   * .what = give it its name, there after a power cut as this returns
   *
   * .note = where a file has that name: `replace` puts this in its place, and `refuse` leaves that one, and
   *   says `taken`. the kernel decides, so of two that refuse at the same instant one lands
   */
  land: (options: { atPeer: 'replace' | 'refuse' }) => 'landed' | 'taken';

  /** take it away again, where it never landed */
  drop: () => void;
}

/**
 * .what = write a file whole and sync it, under another name in the same dir
 * .why = that write and its sync are the slow part, so whoever lands it under a lock does them before
 */
export const genFileDurableDraft = (
  input: { path: string; content: string },
  options?: { mode?: number },
): FileDurableDraft => {
  const dir = dirname(input.path);
  setDirDurable({ dir });
  const aside = join(
    dir,
    `.${basename(input.path)}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`,
  );
  const drop = (): void => rmSync(aside, { force: true });
  try {
    const file = openSync(aside, 'wx', options?.mode);
    try {
      writeFileSync(file, input.content);
      fsyncSync(file);
    } finally {
      closeSync(file);
    }
  } catch (error) {
    drop();
    throw error;
  }
  return {
    drop,
    land: ({ atPeer }) => {
      if (atPeer === 'replace') renameSync(aside, input.path);
      if (atPeer === 'refuse') {
        try {
          linkSync(aside, input.path);
        } catch (error) {
          if (!isErrnoEexist(error)) throw error;
          return 'taken';
        } finally {
          drop();
        }
      }
      setDirSynced({ dir });
      return 'landed';
    },
  };
};

/**
 * .what = make a dir where it isn't there, so that it is there after a power cut too
 * .why = a name is kept by the dir it is in, so each new one has the dir above it synced
 */
const setDirDurable = (input: { dir: string }): void => {
  const highest = mkdirSync(input.dir, { recursive: true });
  if (highest === undefined) return;
  for (
    let at = input.dir;
    at.length >= highest.length && at !== dirname(at);
    at = dirname(at)
  )
    setDirSynced({ dir: dirname(at) });
};

const setDirSynced = (input: { dir: string }): void => {
  const dir = openSync(input.dir, 'r');
  try {
    fsyncSync(dir);
  } finally {
    closeSync(dir);
  }
};
