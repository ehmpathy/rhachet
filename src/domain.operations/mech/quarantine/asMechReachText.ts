import type { MechQuarantineReach } from '@src/domain.objects/mech/MechQuarantineOrder';
import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';

/**
 * .what = whom a quarantine is of, beside its skill, in one line: a trigg, a worktree, a clone
 */
export const asMechReachText = (input: {
  reach: Omit<MechQuarantineReach, 'skill'>;
}): string => {
  const { trigg, tree, clone } = input.reach;
  return [
    trigg === null ? 'on every trigg' : `on ${trigg}`,
    tree === null ? 'across the grove' : `in ${tree}`,
    ...(clone === null
      ? []
      : [`for ${asCloneAddressHuman({ slug: null, serial: clone })} alone`]),
  ].join(' · ');
};
