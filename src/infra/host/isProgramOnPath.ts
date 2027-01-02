import { join } from 'node:path';
import { isProgram } from './isProgram';

/**
 * .what = does this `PATH` lead to a program of that name?
 * .why = a `PATH` that was written down leads to naught once its version manager moves on, and no one is told
 */
export const isProgramOnPath = (input: {
  program: string;
  path: string;
}): boolean =>
  input.path
    .split(':')
    .some((dir) => dir !== '' && isProgram({ path: join(dir, input.program) }));
