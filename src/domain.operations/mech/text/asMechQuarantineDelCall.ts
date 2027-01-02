import type { MechQuarantineReach } from '@src/domain.objects/mech/MechQuarantineOrder';
import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';

/**
 * .what = the command that lifts one quarantine, whole, for a person to paste
 * .why = each message, each denial, and each stop prints it, so it is written by one hand
 *
 * .note = one of every worktree has `--scope grove`, since a `del` without it lifts here alone
 */
export const asMechQuarantineDelCall = (input: {
  reach: MechQuarantineReach;
}): string => {
  const { skill, trigg, tree, clone } = input.reach;
  return [
    'rhx roles mech quarantine del',
    ...(skill === null ? [] : [`--skill ${skill}`]),
    ...(trigg === null ? [] : [`--trigg ${trigg}`]),
    ...(clone === null
      ? []
      : [`--clone ${asCloneAddressHuman({ slug: null, serial: clone })}`]),
    ...(tree === null ? ['--scope grove'] : []),
    '--mode apply',
  ].join(' ');
};
