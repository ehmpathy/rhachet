import type { MechManifestBudgetLayers } from '@src/domain.objects/mech/MechManifestBudget';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { MechManifestPlaces } from '@src/domain.objects/mech/MechManifestPlaces';
import { asMechManifestBudgetOfValues } from '@src/domain.operations/mech/manifest/asMechManifestBudgetOfValues';

import { asMechBudgetValues } from './asMechBudgetValues';
import { asMechBudgetValuesWithinWhole } from './asMechBudgetValuesWithinWhole';

/**
 * .what = a role's or a repo's layers, each within the one above it, and a fault for each that was not
 * .why = `default` ≤ `maximum` ≤ `sum`, within one file (`[i004]`). a value that says otherwise never
 *   reaches an invocation
 */
export const asMechBudgetLayersCoherent = (input: {
  budget: MechManifestBudgetLayers;
  places: MechManifestPlaces;
}): { budget: MechManifestBudgetLayers; faults: MechManifestFault[] } => {
  const { budget, places } = input;
  const sum = asMechBudgetValues({ budget: budget.sum ?? null });
  const written = asMechBudgetValues({ budget: budget.per?.maximum ?? null });
  const maximum = asMechBudgetValuesWithinWhole({
    path: 'budget.per.maximum',
    values: written,
    places,
    above: { sum, maximum: {} },
  });
  const byDefault = asMechBudgetValuesWithinWhole({
    path: 'budget.per.default',
    values: asMechBudgetValues({ budget: budget.per?.default ?? null }),
    places,
    above: { sum, maximum: written },
  });
  return {
    budget: {
      ...(budget.sum && { sum: budget.sum }),
      ...(budget.per && {
        per: {
          ...(budget.per.default && {
            default: asMechManifestBudgetOfValues({
              values: byDefault.values,
              reason: budget.per.default.reason ?? null,
            }),
          }),
          ...(budget.per.maximum && {
            maximum: asMechManifestBudgetOfValues({
              values: maximum.values,
              reason: budget.per.maximum.reason ?? null,
            }),
          }),
        },
      }),
    },
    faults: [...byDefault.faults, ...maximum.faults],
  };
};
