import type { MechTreeDir } from './genMechTreeDir';
import { genMechTreePlaces } from './genMechTreePlaces';

/**
 * .what = a worktree, and its runtime dir where this shell may have one
 */
export type MechTreeOnDisk = Omit<MechTreeDir, 'dir'> & {
  dir: string | null;
};

/**
 * .what = a worktree, for what reads and lifts its quarantines
 * .why = a marker is a file in the worktree, and it refuses in a shell with no runtime dir too. so whoever is
 *   refused there can see it and lift it there
 */
export const genMechTreeOnDisk = (input: {
  gitroot: string;
}): MechTreeOnDisk => {
  const { tree, runtime } = genMechTreePlaces(input);
  return { tree: tree.tree, tree8: tree.tree8, dir: runtime };
};
