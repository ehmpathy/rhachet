import type { IsoTimeStamp } from 'iso-time';

import { daoMechKeeperBox } from '@src/access/daos/daoMechKeeperBox';
import type { MechBoxLook } from '@src/domain.objects/mech/MechBoxLook';
import type { MechScope } from '@src/domain.objects/mech/MechScope';
import { getAllMechSlicesCompiled } from '@src/domain.operations/mech/budget/getAllMechSlicesCompiled';
import { getAllMechTreesFound } from '@src/domain.operations/mech/invocation/getAllMechTreesFound';
import { getOneCgroupDelegated } from '@src/infra/cgroup/getOneCgroupDelegated';

import { join } from 'node:path';
import { getOneMechBoxLook } from './getOneMechBoxLook';

/**
 * .what = one look at a box, and the keeper and the trigg that it is of
 */
export interface MechBoxLookOf {
  skill: string;

  /** the one that filled it, as its records have it */
  trigg: string;
  look: MechBoxLook;
}

/**
 * .what = a look, made now, at each keeper's box in a scope that is there
 * .why = `cost` and `statistics` read the same looks, whichever worktrees they are asked of
 *
 * .note = one with no line of its own is no one's yet, so no report can have it
 */
export const getAllMechBoxLooks = (input: {
  scope: MechScope;
  now: IsoTimeStamp;
}): MechBoxLookOf[] => {
  const { scope, now } = input;
  const { root } = getOneCgroupDelegated({ pid: process.pid });
  if (root === null) return [];
  const trees =
    scope.kind === 'tree'
      ? [scope.tree]
      : getAllMechTreesFound().flatMap(({ tree, boxes }) =>
          boxes.length > 0 ? [tree] : [],
        );
  return trees.flatMap((tree) =>
    getAllMechSlicesCompiled({ gitroot: tree }).boxes.flatMap(
      ({ skill, node }): MechBoxLookOf[] => {
        const look = getOneMechBoxLook({ node: join(root, node), now });
        const line = look && daoMechKeeperBox.get({ tree, skill });
        return look && line ? [{ skill, trigg: line.trigg, look }] : [];
      },
    ),
  );
};
