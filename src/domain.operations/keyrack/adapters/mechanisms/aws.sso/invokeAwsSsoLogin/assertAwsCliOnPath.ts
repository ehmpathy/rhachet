import { ConstraintError } from 'helpful-errors';

import { isCommandOnPath } from './isCommandOnPath';

/**
 * .what = refuse, as the caller's to fix, when no aws cli is on PATH
 * .why = every sso path shells out to the aws cli; its absence must name the install, at the
 *        first call that needs it, never surface later as an unexpected fault of some command
 */
export const assertAwsCliOnPath = (input: { profileName: string }): void => {
  if (isCommandOnPath({ command: 'aws' })) return;
  throw new ConstraintError('aws cli not found', {
    profileName: input.profileName,
    hint: 'install the aws cli v2 (>= 2.22): https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html',
  });
};
