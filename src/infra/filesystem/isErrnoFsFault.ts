/**
 * .what = the errnos a filesystem write or remove may raise on a real disk, beyond absence
 * .why = a sweep that reports each fault and goes on must still let a logic defect escape;
 *   only these codes are a disk's answer, and every other throw is ours to fix
 */
const ERRNOS_FS_FAULT: readonly string[] = [
  'EACCES',
  'EPERM',
  'EROFS',
  'ENOTDIR',
  'EISDIR',
  'EBUSY',
  'ENOTEMPTY',
  'ENOSPC',
  'EIO',
  'ELOOP',
  'ENAMETOOLONG',
];

/**
 * .what = is this a node fs error whose code is one a disk may answer with
 * .why = a structural check, since an fs error thrown across a vm realm (e.g. under jest)
 *   fails `instanceof Error`
 */
export const isErrnoFsFault = (
  error: unknown,
): error is Error & { code: string } =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  typeof error.code === 'string' &&
  ERRNOS_FS_FAULT.includes(error.code) &&
  'message' in error &&
  typeof error.message === 'string';
