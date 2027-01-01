import {
  MECH_BUDGET_KEYS,
  MECH_BUDGET_KEYS_LISTED,
} from '@src/domain.objects/mech/MechBudgetKey';
import type { MechBudgetLayers } from '@src/domain.objects/mech/MechBudgetLayers';

import type { RoleMechsOfRef } from './getAllMechBudgetsChosen';
import { getAllMechsOfRole } from './getAllMechsOfRole';
import {
  getOneMechBudgetForInvocation,
  type MechBudgetLimits,
} from './getOneMechBudgetForInvocation';

/**
 * .what = the binds on each keeper's box
 * .why = a box is one for every trigg, so its own skill's budget binds it, its role's and the repo's
 *   after it, and no trigg's (F305)
 */
export const getAllMechBoxesChosen = (input: {
  roles: RoleMechsOfRef[];
  repo: MechBudgetLayers;
}): { address: string; limits: MechBudgetLimits }[] =>
  input.roles.flatMap(({ mechs }) =>
    getAllMechsOfRole({ mechs }).flatMap(({ address, keeper, budget }) => {
      if (!keeper) return [];
      const limits = getOneMechBudgetForInvocation({
        trigg: null,
        skill: budget,
        role: mechs.budget,
        repo: input.repo,
        limit: null,
      });

      // the rest are of one invocation, by its `per` line. .note = deliberate mutation: it was made just above
      for (const key of MECH_BUDGET_KEYS_LISTED)
        if (MECH_BUDGET_KEYS[key].binds !== 'box') limits[key] = null;
      return [{ address, limits }];
    }),
  );
