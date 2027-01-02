import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asRoleAddress } from '@src/domain.operations/mech/address/asRoleAddress';

import type { MechBudgetChosen } from './getAllMechBudgetsChosen';
import type { MechBudgetLimits } from './getOneMechBudgetForInvocation';

/**
 * .what = the limits of the first line of the flat file that fits an invocation, as a gate reads it; null where none does
 * .why = whoever tells of a budget, or gives one, has the very one that the gate would
 */
export const getOneMechLimitsFitted = (input: {
  chosen: MechBudgetChosen[];
  of: {
    skill: string;
    trigg: string;

    /** null for a call that no role declares */
    invoke: string | null;

    /** the address of the role that declares it; null where any may */
    role: string | null;
  };
}): MechBudgetLimits | null => {
  const { skill, trigg, invoke, role } = input.of;
  const mech = asMechOfAddress({ address: skill });
  const mechs = [skill, '*', ...(mech ? [`${asRoleAddress(mech)}/*`] : [])];
  const fit = input.chosen.find(
    (one) =>
      mechs.includes(one.mech) &&
      ['*', trigg].includes(one.trigg) &&
      (one.invoke === '*' || one.invoke === invoke) &&
      (one.role === '*' || role === null || one.role === role),
  );
  return fit?.limits ?? null;
};
