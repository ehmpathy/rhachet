import { asMechLockPath } from '@src/domain.operations/mech/tree/asMechLockPath';
import type { MechTreeDir } from '@src/domain.operations/mech/tree/genMechTreeDir';

import { dirname } from 'node:path';

/**
 * .what = the lock of one skill's strikes, markers, lifts, and `struck` notes
 * .why = one that waits for it and one that passes by where a peer has it must mean the same file
 */
export const asMechSkillLockPath = (input: {
  skill: string | null;
  of: 'tree' | 'grove';
  tree: MechTreeDir;
}): string =>
  asMechLockPath({
    dir: input.of === 'grove' ? dirname(input.tree.dir) : input.tree.dir,
    of: { kind: 'skill', name: input.skill ?? '*' },
  });
