import { ConstraintError } from 'helpful-errors';

import type { MechQuarantineReach } from '@src/domain.objects/mech/MechQuarantineOrder';

/**
 * .what = a quarantine that a person asks for → its reason, once whom it is of makes sense
 * .why = a plan and the act refuse by the same words, so a plan that passes is one that will be set
 */
export const asMechQuarantineReasonChecked = (input: {
  reach: Omit<MechQuarantineReach, 'tree'>;
  reason: string | null;
}): string => {
  const { skill, trigg, clone } = input.reach;
  const reason = input.reason?.trim();
  if (skill === null && trigg === null)
    throw new ConstraintError('a quarantine is of a skill, a trigg, or both', {
      hint: 'name one: --skill <skill>, --trigg <trigg>',
    });
  if (!reason)
    throw new ConstraintError('a quarantine by hand needs a reason', {
      hint: "whoever it stops will read it: --reason '<why>'",
    });
  if (trigg?.startsWith('cron://') && clone !== null)
    throw new ConstraintError('a cron serves no one clone', {
      trigg,
      clone,
      hint: 'leave --clone out: that quarantine would refuse naught',
    });
  return reason;
};
