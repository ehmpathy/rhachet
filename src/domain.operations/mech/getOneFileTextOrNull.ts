import { readFileSync } from 'node:fs';

/**
 * .what = the text of a file, or null where it vanished before the read
 * .why = a list then a read is not atomic: a marker a peer lifts, or a process that exits, can go
 *   between the two, and that is an absence, never a fault
 *
 * .note = only ENOENT (gone) and ESRCH (a /proc entry of an exited process) read as null; every
 *   other errno, EACCES among them, throws
 */
export const getOneFileTextOrNull = (input: {
  path: string;
}): string | null => {
  try {
    return readFileSync(input.path, 'utf-8');
  } catch (error) {
    if (isErrnoGone({ error })) return null;
    throw error;
  }
};

/**
 * .what = whether a thrown value is an errno of a path that is gone
 * .note = read by shape, never by `instanceof Error`: an fs error from another realm (a test vm)
 *   is no instance of this realm's Error
 */
const isErrnoGone = (input: { error: unknown }): boolean =>
  typeof input.error === 'object' &&
  input.error !== null &&
  'code' in input.error &&
  (input.error.code === 'ENOENT' || input.error.code === 'ESRCH');
