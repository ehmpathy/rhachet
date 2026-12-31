import { accessSync, constants } from 'node:fs';
import { asErrnoCode } from './asErrnoCode';

/**
 * .what = whether a file may be run
 * .why = a skills dir has notes, tests, and assets beside its skills, and only what can run needs a limit
 */
export const isFileExecutable = (input: { path: string }): boolean => {
  try {
    accessSync(input.path, constants.X_OK);
    return true;
  } catch (error) {
    if (asErrnoCode({ error }) === 'EACCES') return false;
    throw error;
  }
};
