import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

import { statSync } from 'node:fs';

/**
 * .what = is there no worktree at that path?
 * .why = what a gone one left is taken away. so only the disk's own "no such" counts: a dir that can't be
 *   looked into, as on a disk that isn't mounted for now, is there
 */
export const isMechTreeGone = (input: { tree: string }): boolean => {
  try {
    statSync(input.tree);
    return false;
  } catch (error) {
    return ['ENOENT', 'ENOTDIR'].includes(asErrnoCode({ error }) ?? '');
  }
};
