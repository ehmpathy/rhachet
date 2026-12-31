import type { MechScope } from '@src/domain.objects/mech/MechScope';
import type { MechSumOwner } from '@src/domain.objects/mech/MechSumOwner';
import { asMechTreeHash } from '@src/domain.operations/mech/budget/asMechTreeHash';
import { getAllMechSlicesCompiled } from '@src/domain.operations/mech/budget/getAllMechSlicesCompiled';
import { getOneCgroupDelegated } from '@src/infra/cgroup/getOneCgroupDelegated';
import {
  type CgroupUsage,
  getOneCgroupUsage,
} from '@src/infra/cgroup/getOneCgroupUsage';

import { join } from 'node:path';
import { getAllMechTreesWithBoxes } from './getAllMechTreesWithBoxes';

/**
 * .what = the ram in the node of one sum, as it is now, and whose sum it is
 */
export interface MechSumLookOf {
  owner: MechSumOwner;
  tree8: string;

  /** its name, as a record has it */
  node: string;
  ram: Pick<CgroupUsage['ram'], 'now' | 'max'>;
}

/**
 * .what = a look, made now, at the node of each sum in a scope that a keeper's box is in
 * .why = a server grows after the last invocation that saw it, and a sum set by that older figure would end
 *   a sound one (F310)
 *
 * .note = a sum with no keeper in it is no slice, and is not looked at: once its invocations are over it is
 *   empty, and each of their records has its figure
 */
export const getAllMechSumLooks = (input: {
  scope: MechScope;
}): MechSumLookOf[] => {
  const { root } = getOneCgroupDelegated({ pid: process.pid });
  if (root === null) return [];
  return getAllMechTreesWithBoxes(input).flatMap((tree) =>
    getAllMechSlicesCompiled({ gitroot: tree }).sums.flatMap(
      (sum): MechSumLookOf[] => {
        const usage = getOneCgroupUsage({ node: join(root, sum.node) });
        const owner = asOwnerOrNull({ address: sum.owner });
        if (!usage || !owner) return [];
        const { slug: node, ram } = usage;
        return [{ owner, tree8: asMechTreeHash({ path: tree }), node, ram }];
      },
    ),
  );
};

/** the flat file has a role by its address, and the repo as `*` */
const asOwnerOrNull = (input: { address: string }): MechSumOwner | null => {
  if (input.address === '*') return { kind: 'repo' };
  const [, repo, role] =
    /^repo=([^/]+)\/role=([^/]+)$/.exec(input.address) ?? [];
  return repo && role ? { kind: 'role', role: { repo, role } } : null;
};
