import { ConstraintError, MalfunctionError } from 'helpful-errors';

import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

/**
 * .what = cast a spawn fault into the error that names who fixes it
 * .why = an absent or unrunnable binary (or a shebang to an absent interpreter) is the
 *        caller's to fix by an install; any other errno is the system's
 */
export const asAwsSsoLoginSpawnError = (input: {
  profileName: string;
  error: Error;
}): ConstraintError | MalfunctionError => {
  const errno = asErrnoCode({ error: input.error });
  const meta = {
    profileName: input.profileName,
    errno,
    reason: input.error.message,
    cause: input.error,
  };
  if (errno === 'ENOENT' || errno === 'EACCES')
    return new ConstraintError('aws cli could not be started', {
      ...meta,
      hint: 'install the aws cli v2 (>= 2.22): https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html',
    });
  return new MalfunctionError('aws cli could not be started', meta);
};
