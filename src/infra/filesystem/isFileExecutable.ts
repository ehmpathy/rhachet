import { accessSync, constants, statSync } from 'node:fs';
import { asErrnoCode } from './asErrnoCode';

/**
 * .what = whether a file may be run
 * .why = a skills dir has notes, tests, and assets beside its skills, and only what can run needs a limit
 *
 * .note = a dir has the same bit, and there it says that it may be entered: so a dir is false
 */
export const isFileExecutable = (input: { path: string }): boolean => {
  try {
    accessSync(input.path, constants.X_OK);
    return statSync(input.path).isFile();
  } catch (error) {
    if (asErrnoCode({ error }) === 'EACCES') return false;
    throw error;
  }
};
