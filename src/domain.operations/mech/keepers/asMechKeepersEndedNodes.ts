import type { TreeNode } from '@src/utils/asTreeNodeLines';

import type { MechKeeperBoxesOfReach } from './setMechKeeperBoxesOfReach';

/**
 * .what = each keeper that a quarantine ended as it was set; none where it reached no keeper
 * .why = one quarantine of a trigg, or of the whole box, may end many, in worktrees that no one had in mind
 */
export const asMechKeepersEndedNodes = (input: {
  changed: Pick<MechKeeperBoxesOfReach['changed'][number], 'tree' | 'skill'>[];

  /** the worktree of whoever asked: one of it is told by its skill alone */
  tree: string;
}): TreeNode[] =>
  input.changed.length === 0
    ? []
    : [
        {
          text: 'ended with it = all that these keepers kept up',
          below: input.changed.flatMap(({ tree, skill }) => [
            tree === input.tree ? skill : `${skill}, in ${tree}`,
          ]),
        },
      ];
