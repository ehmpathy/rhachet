import { ConstraintError, MalfunctionError } from 'helpful-errors';

import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

/**
 * .what = the errnos of a token write that the user of this box can cure
 * .why = a path not writable, a read-only mount, a full disk, or a dir where a file belongs: each
 *        is this box's to fix, so it is a ConstraintError with the fix named
 */
const ERRNOS_CURABLE = new Set([
  'EACCES',
  'EPERM',
  'EROFS',
  'ENOSPC',
  'EDQUOT',
  'ENOTDIR',
  'EISDIR',
]);

/**
 * .what = cast a fault of the sso token write into the error a caller acts on
 * .why = a curable fault names the path and the fix; any other fault is a defect, never sent to a
 *        permissions fix it would not cure. each keeps the original error as its cause
 *
 * .note = the token aws returned is never in the error; only the path and the errno
 */
export const asAwsSsoTokenWriteError = (input: {
  error: unknown;
  profileName: string;
  path: string;
}): ConstraintError | MalfunctionError => {
  const errno = asErrnoCode({ error: input.error });
  const cause = input.error instanceof Error ? input.error : undefined;
  if (errno !== null && ERRNOS_CURABLE.has(errno))
    return new ConstraintError(
      'the sso login was approved, but its token file could not be written',
      {
        profileName: input.profileName,
        path: input.path,
        errno,
        hint: `make ${input.path} and its dir writable by this user, with room to write, then re-run; the approval is used, so a fresh code follows`,
        cause,
      },
    );
  return new MalfunctionError(
    'the sso login was approved, but the token write failed',
    {
      profileName: input.profileName,
      path: input.path,
      errno,
      hint: 're-run; the approval is used, so a fresh code follows. if it recurs, report it with this error',
      cause,
    },
  );
};
