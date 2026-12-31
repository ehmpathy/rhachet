import { setLinkInPlace } from '@src/infra/filesystem/setLinkInPlace';

import { dirname, relative, resolve } from 'node:path';

/**
 * .what = creates or updates a symlink to a single file
 * .why = enables idempotent symlink creation for role files (readme, boot, keyrack)
 *
 * .note = the link is relative, so a repo that moves keeps it
 */
export const symlinkFile = (input: {
  sourcePath: string;
  targetPath: string;
}): { status: 'created' | 'updated' | 'unchanged' } => {
  const path = resolve(input.targetPath);
  return setLinkInPlace({
    path,
    target: relative(dirname(path), resolve(input.sourcePath)),
    kind: 'file',
  });
};
