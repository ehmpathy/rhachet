import { randomBytes } from 'node:crypto';
import { linkSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

/**
 * .what = findsert a file whole: write it where none is, keep the one that is
 * .why = two racers that both find the path free must not both win; a link into place fails with
 *   EEXIST for the loser, so exactly one content lands and only its writer reads `isNew: true`
 *
 * .note = the temp file sits beside the target, so the link never crosses a filesystem
 * .note = the errno is read by shape: an fs error from another realm fails `instanceof Error`
 */
export const genFileAtomic = (input: {
  path: string;
  content: string;
}): { isNew: boolean } => {
  const dir = dirname(input.path);
  mkdirSync(dir, { recursive: true });
  const pathTemp = join(
    dir,
    `.${basename(input.path)}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`,
  );
  writeFileSync(pathTemp, input.content, 'utf8');
  try {
    linkSync(pathTemp, input.path);
    return { isNew: true };
  } catch (error) {
    if (isErrnoExtant({ error })) return { isNew: false };
    throw error;
  } finally {
    rmSync(pathTemp, { force: true });
  }
};

/**
 * .what = whether a thrown value is the errno of a path already taken
 */
const isErrnoExtant = (input: { error: unknown }): boolean =>
  typeof input.error === 'object' &&
  input.error !== null &&
  'code' in input.error &&
  input.error.code === 'EEXIST';
