import type {
  MechBudgetKey,
  MechBudgetValues,
} from '@src/domain.objects/mech/MechBudgetKey';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { MechManifestPlaces } from '@src/domain.objects/mech/MechManifestPlaces';

import { asMechBudgetAmount } from './asMechBudgetAmount';
import { asMechBudgetValueQuoted } from './asMechBudgetValueQuoted';

/**
 * .what = the values of one budget, none above the whole it is a part of, and a fault for each that was
 * .why = a part above its whole says what can never be so (`[i004]`): it is lowered, and its author is
 *   told which of the two to change
 *
 * .note = only what is above a sum is changed here. a value above a maximum is left as written, since
 *   `getOneMechBudgetForInvocation` lowers it, and then says that the maximum is what binds
 */
export const asMechBudgetValuesWithinWhole = (input: {
  path: string;
  values: MechBudgetValues;
  places: MechManifestPlaces;

  /**
   * .what = the same file's layers above it
   */
  above: { sum: MechBudgetValues; maximum: MechBudgetValues };
}): { values: MechBudgetValues; faults: MechManifestFault[] } => {
  const { path, places, above } = input;
  const faults: MechManifestFault[] = [];
  const asWithin = <TKey extends MechBudgetKey>(
    key: TKey,
  ): MechBudgetValues[TKey] => {
    const value: MechBudgetValues[TKey] = input.values[key];
    const ofMaximum: MechBudgetValues[TKey] = above.maximum[key];
    const ofSum: MechBudgetValues[TKey] = above.sum[key];
    const whole = ofMaximum ?? ofSum;
    if (value === undefined || whole === undefined) return value;
    if (asMechBudgetAmount({ value }) <= asMechBudgetAmount({ value: whole }))
      return value;

    // a mod's limit over a package's own value is what the mod is for, and no one here can lower that value
    const pathWhole = `${ofMaximum === undefined ? 'budget.sum' : 'budget.per.maximum'}.${key}`;
    const at = places[`${path}.${key}`];
    const bound = ofMaximum === undefined ? whole : value;
    if (at?.owner === 'package' && places[pathWhole]?.owner === 'here')
      return bound;

    // which of the two is the whole, and how far up it may go
    const said = asMechBudgetValueQuoted({ value });
    const saidWhole = asMechBudgetValueQuoted({ value: whole });
    const placeWhole = places[pathWhole]?.place ?? pathWhole;
    const raise =
      ofMaximum === undefined
        ? 'raise the sum'
        : ofSum === undefined
          ? 'raise the maximum'
          : `raise the maximum, up to \`budget.sum.${key}\` (${asMechBudgetValueQuoted({ value: ofSum })})`;
    faults.push({
      answer: 'lowered',
      file: at?.file ?? '',
      line: at?.line ?? null,
      place: at?.place ?? `${path}.${key}`,
      what: `${said} is above \`${placeWhole}\`, ${saidWhole}. lower it to at most that, or ${raise}`,
      binds: `${placeWhole} = ${saidWhole}`,
      owner: at?.owner ?? 'here',
    });
    return bound;
  };
  const values: MechBudgetValues = {
    'time.wall': asWithin('time.wall'),
    'time.cpu': asWithin('time.cpu'),
    'iron.cpu.rate': asWithin('iron.cpu.rate'),
    'iron.ram.size': asWithin('iron.ram.size'),
    'iron.disk.size': asWithin('iron.disk.size'),
    'iron.disk.rate': asWithin('iron.disk.rate'),
    'proc.width': asWithin('proc.width'),
    'proc.depth': asWithin('proc.depth'),
  };
  return { values, faults };
};
