import { asMechQuarantineDir } from '@src/access/daos/daoMechQuarantineOrder/asMechQuarantineDir';
import { asMechLockPath } from '@src/domain.operations/mech/tree/asMechLockPath';
import type { MechTreeOnDisk } from '@src/domain.operations/mech/tree/genMechTreeOnDisk';

import { dirname } from 'node:path';

/**
 * .what = the lock of one skill's strikes, markers, lifts, and `struck` notes
 * .why = one that waits for it and one that passes by where a peer has it must mean the same file
 *
 * .note = a shell with no runtime dir has it beside the markers, for they are all it has to guard. a peer that has
 *   such a dir locks there, so the two don't wait on each other: each marker is written whole, and the last act counts
 */
export const asMechSkillLockPath = (input: {
  skill: string | null;
  of: 'tree' | 'grove';
  tree: MechTreeOnDisk;
}): string =>
  asMechLockPath({
    dir: asDirOfLocks(input),
    of: { kind: 'skill', name: input.skill ?? '*' },
  });

const asDirOfLocks = (input: {
  of: 'tree' | 'grove';
  tree: MechTreeOnDisk;
}): string => {
  const { tree, dir } = input.tree;
  const isGrove = input.of === 'grove';
  if (dir !== null) return isGrove ? dirname(dir) : dir;
  return asMechQuarantineDir({
    place: isGrove ? { kind: 'grove' } : { kind: 'tree', tree },
  });
};
