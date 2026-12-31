import { setSymlinkSwapped } from '@src/infra/setSymlinkSwapped';

import { lstatSync, readlinkSync } from 'node:fs';

/**
 * .what = a link at a path, that leads where it is told to
 * .why = a link that is taken away and made again is gone for an instant, and a guard that is called just
 *   then finds no skill. one that is swapped in is never gone
 *
 * .note = a link that leads there already is left as it is: naught is written
 * .note = a file at the path gives way to the link; a dir there is refused by the rename itself
 */
export const setLinkInPlace = (input: {
  path: string;
  target: string;
}): { status: 'created' | 'updated' | 'unchanged' } => {
  // it leads there already
  const stats = lstatSync(input.path, { throwIfNoEntry: false });
  if (stats?.isSymbolicLink() && readlinkSync(input.path) === input.target)
    return { status: 'unchanged' };

  setSymlinkSwapped(input);
  return { status: stats ? 'updated' : 'created' };
};
