import { asErrnoCode } from './asErrnoCode';

/**
 * .what = what a disk said as it would not take a write, `ENOSPC: no space left on device, write`; null for
 *   any other fault
 * .why = a write that a disk refused is told of and gone on from. a fault of ours is thrown, or it would be
 *   blamed on a disk that has room
 */
export const asDiskRefusalOrNull = (input: {
  error: unknown;
}): string | null => {
  const code = asErrnoCode(input);
  if (code === null || !CODES.includes(code)) return null;
  const { error } = input;
  return typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
    ? error.message
    : code;
};

/** no room, a quota, a disk that is read-only or broken, and a dir that this person may not write */
const CODES = [
  'ENOSPC',
  'EDQUOT',
  'EROFS',
  'EIO',
  'EACCES',
  'EPERM',
  'EFBIG',
  'EMFILE',
  'ENFILE',
  'EEXIST',
  'ENOTDIR',
  'EISDIR',
];
