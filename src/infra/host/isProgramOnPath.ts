import { accessSync, constants } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = does this `PATH` lead to a program of that name?
 * .why = a `PATH` that was written down leads to naught once its version manager moves on, and no one is told
 */
export const isProgramOnPath = (input: {
  program: string;
  path: string;
}): boolean =>
  input.path.split(':').some((dir) => {
    if (dir === '') return false;
    try {
      accessSync(join(dir, input.program), constants.X_OK);
      return true;
    } catch {
      // not there, or not ours to run: the next dir may have it
      return false;
    }
  });
