import { randomBytes } from 'node:crypto';
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

/**
 * .what = write a file whole, via a temp file in the same dir then a rename
 * .why = a reader never sees a partial file, and two racers each land one whole
 *        content — rename is atomic on posix within one filesystem
 * .note = options.mode sets the permission bits the file lands with (e.g. 0o600 for a
 *        credential); the temp file is created fresh, so the mode applies from birth
 */
export const setFileAtomic = (
  input: { path: string; content: string },
  options?: { mode?: number },
): void => {
  // the temp file sits beside the target, so the rename never crosses a filesystem
  // its name has the first part of the target's alone: a name stops at 255 bytes, and the target's may be near that
  const dir = dirname(input.path);
  mkdirSync(dir, { recursive: true });
  const pathTemp = join(
    dir,
    `.${basename(input.path).slice(0, 100)}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`,
  );

  // write the temp, then swap it in; drop the temp if either fails, as where the disk is full
  // an absent mode falls to node's default (0o666, less the umask)
  try {
    writeFileSync(pathTemp, input.content, { mode: options?.mode });
    renameSync(pathTemp, input.path);
  } catch (error) {
    rmSync(pathTemp, { force: true });
    throw error;
  }
};
