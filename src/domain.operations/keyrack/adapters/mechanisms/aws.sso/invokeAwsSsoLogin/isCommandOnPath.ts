import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

import { accessSync, constants } from 'node:fs';
import { delimiter, join } from 'node:path';
import { asCommandFileNames } from './asCommandFileNames';

/**
 * .what = check whether an executable of this name sits on PATH
 * .why = a direct read of the filesystem, so the check costs no child process
 *
 * .note = on win32 each PATHEXT suffix is probed too, since `aws` sits on disk as `aws.exe`
 */
export const isCommandOnPath = (input: { command: string }): boolean => {
  const dirs = (process.env['PATH'] ?? '').split(delimiter).filter(Boolean);
  const fileNames = asCommandFileNames({
    command: input.command,
    platform: process.platform,
    pathext: process.env['PATHEXT'] ?? null,
  });
  const paths = dirs.flatMap((dir) => fileNames.map((name) => join(dir, name)));
  return paths.some((path) => {
    try {
      accessSync(path, constants.X_OK);
      return true;
    } catch (error) {
      // absent here, not executable, or a PATH entry that is not a dir: not on PATH via this dir
      const code = asErrnoCode({ error });
      if (code === 'ENOENT' || code === 'EACCES' || code === 'ENOTDIR')
        return false;
      throw error;
    }
  });
};
