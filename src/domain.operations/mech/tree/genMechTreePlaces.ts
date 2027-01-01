import { asMechTreeHash } from '@src/domain.operations/mech/budget/asMechTreeHash';
import { withDiskRefusalAsNull } from '@src/infra/filesystem/withDiskRefusalAsNull';

import { realpathSync } from 'node:fs';
import { genMechTreeDir } from './genMechTreeDir';

/**
 * .what = the worktree, and its runtime dir where this person may have one
 * .why = a box with no runtime dir still refuses what is quarantined, and still has a ledger
 */
export const genMechTreePlaces = (input: {
  gitroot: string;
}): { tree: { tree: string; tree8: string }; runtime: string | null } => {
  const made = withDiskRefusalAsNull(() => genMechTreeDir(input));
  if (made) return { tree: made, runtime: made.dir };
  const tree = realpathSync(input.gitroot);
  return {
    tree: { tree, tree8: asMechTreeHash({ path: tree }) },
    runtime: null,
  };
};
