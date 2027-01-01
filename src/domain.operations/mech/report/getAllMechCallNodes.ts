import { getOneMechCallOfAddress } from '@src/domain.operations/mech/address/getOneMechCallOfAddress';
import { asMechCallLines } from '@src/domain.operations/mech/text/asMechCallLines';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

/**
 * .what = the hooks of a report that a hash names, each once with the command it is of, as one branch; none where no
 *   such hook is in it
 * .why = a report names each many times over, so the command is told one time, beside no figure
 *
 * .note = one that no manifest of this worktree has any more is left out: its address is all that is known of it
 */
export const getAllMechCallNodes = (
  input: { skills: string[] },
  context: { tree: string },
): TreeNode[] => {
  const below = Array.from(new Set(input.skills))
    .sort()
    .flatMap((skill) => {
      const call = getOneMechCallOfAddress({ address: skill }, context);
      const lines = asMechCallLines({ skill, call });
      return lines.length > 0 ? [{ text: skill, below: lines }] : [];
    });
  return below.length > 0
    ? [{ text: 'each hook above that a hash names', below }]
    : [];
};
