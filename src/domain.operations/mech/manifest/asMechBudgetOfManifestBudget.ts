import { MechBudget } from '@src/domain.objects/mech/MechBudget';
import type { MechManifestBudget } from '@src/domain.objects/mech/MechManifestBudget';

/**
 * .what = a budget as an author wrote it → the same with every key present, null for each no one wrote
 * .why = past this point no one asks whether a key is there, only whether it has a value
 */
export const asMechBudgetOfManifestBudget = (input: {
  budget: MechManifestBudget;
}): MechBudget => {
  const { time, iron, proc, reason } = input.budget;
  return new MechBudget({
    time: {
      wall: time?.wall ?? null,
      cpu: time?.cpu ?? null,
    },
    iron: {
      cpu: {
        rate: iron?.cpu?.rate ?? null,
      },
      ram: {
        size: iron?.ram?.size ?? null,
      },
      disk: {
        size: iron?.disk?.size ?? null,
        rate: iron?.disk?.rate ?? null,
      },
    },
    proc: {
      width: proc?.width ?? null,
      depth: proc?.depth ?? null,
    },
    reason: reason ?? null,
  });
};
