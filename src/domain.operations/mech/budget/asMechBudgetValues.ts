import type { MechBudget } from '@src/domain.objects/mech/MechBudget';
import type { MechBudgetValues } from '@src/domain.objects/mech/MechBudgetKey';
import type { MechManifestBudget } from '@src/domain.objects/mech/MechManifestBudget';

/**
 * .what = a budget in its groups → a value per key, side by side
 * .why = the way back from `asMechManifestBudgetOfValues`: a comparison and a merge go key by key
 *
 * .note = a key with no value is undefined, whether its author left it out or it is null
 */
export const asMechBudgetValues = (input: {
  budget: MechManifestBudget | MechBudget | null;
}): MechBudgetValues => {
  const { time, iron, proc } = input.budget ?? {};
  return {
    'time.wall': time?.wall ?? undefined,
    'time.cpu': time?.cpu ?? undefined,
    'iron.cpu.rate': iron?.cpu?.rate ?? undefined,
    'iron.ram.size': iron?.ram?.size ?? undefined,
    'iron.disk.size': iron?.disk?.size ?? undefined,
    'iron.disk.rate': iron?.disk?.rate ?? undefined,
    'proc.width': proc?.width ?? undefined,
    'proc.depth': proc?.depth ?? undefined,
  };
};
