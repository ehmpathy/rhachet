import {
  MECH_BUDGET_KEYS_LISTED,
  type MechBudgetKey,
} from '@src/domain.objects/mech/MechBudgetKey';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';

import type { MechBudgetChosen } from './getAllMechBudgetsChosen';

/**
 * .what = each disk key that a skill's invocations have, by the skill's role
 * .why = a limit on the disk limits naught where no skill below it has the key, and who wrote it is told so
 */
export const getAllMechDiskKeysUsed = (input: {
  chosen: MechBudgetChosen[];
}): { ref: RoleLinkRef; key: MechBudgetKey }[] =>
  input.chosen.flatMap(({ mech: address, limits }) => {
    const mech = asMechOfAddress({ address });
    if (!mech) return [];
    return MECH_BUDGET_KEYS_LISTED.flatMap((key) =>
      key.startsWith('iron.disk.') && limits[key]
        ? [{ ref: { repo: mech.repo, role: mech.role }, key }]
        : [],
    );
  });
