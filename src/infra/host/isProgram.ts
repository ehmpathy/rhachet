import { accessSync, constants } from 'node:fs';

/**
 * .what = is there a file at this path that this person may run?
 * .why = whoever looks for a program looks in more than one place, and goes on to the next at a no
 *
 * .note = whatever keeps us from it, it is no program of ours to run: so no error is thrown. `isFileExecutable`
 *   is its peer where the file is known to be there
 */
export const isProgram = (input: { path: string }): boolean => {
  try {
    accessSync(input.path, constants.X_OK);
    return true;
  } catch {
    return false;
  }
};
