import type { MechBoxCompiled } from '@src/domain.operations/mech/budget/asMechSlicesOfBudgetsText';
import { isCgroupPopulated } from '@src/infra/cgroup/isCgroupPopulated';

import { join } from 'node:path';
import { asMechKeeperCallsNode } from './asMechKeeperCallsNode';

/**
 * .what = is any process of a keeper up: in its box, or in a skill that one of those called?
 * .why = whoever shuts a keeper, or tells how it is, means both. so the two never answer it apart
 *
 * .note = who fills a box is one question less: `genMechKeeperBox` asks that of the box's own node alone, since a
 *   skill that was called from in there is on its own budget and fills no box
 */
export const isMechKeeperUp = (
  input: Pick<MechBoxCompiled, 'node'>,
  context: { root: string },
): boolean =>
  [input.node, asMechKeeperCallsNode(input)].some((node) =>
    isCgroupPopulated({ node: join(context.root, node) }),
  );
