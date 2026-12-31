import { UnexpectedCodePathError } from 'helpful-errors';

import {
  ISO_QUANT_FAMILIES,
  ISO_QUANT_UNITS,
  type IsoQuant,
  type IsoQuantFamily,
  type IsoQuantUnitOf,
} from './IsoQuant';

/**
 * .what = a count of a family's base unit → a quant a person can read: 1688207360 → `'MiB 1610'`
 * .why = a report and a mod to paste show the same form that an author writes
 *
 * .note = the largest unit that shows it exactly. where only bytes would, the largest that keeps
 *   three digits, to the nearest whole one: a measured size is never exact in any
 * .note = cores are to the nearest hundredth
 */
export const asIsoQuantOfCount = <TFamily extends IsoQuantFamily>(input: {
  count: number;
  family: TFamily;
}): IsoQuant<TFamily> => {
  const { family } = input;
  if (!Number.isFinite(input.count) || input.count < 0)
    throw new UnexpectedCodePathError('no amount has such a count', input);
  const count =
    family === 'CORE'
      ? Math.round(input.count * 100) / 100
      : Math.round(input.count);

  // the units of the family, the largest first
  const units = getAllUnitsOfFamily({ family }).sort((a, b) => b.per - a.per);
  const base = units.at(-1);
  if (!base) throw new UnexpectedCodePathError('a family with no unit', input);
  if (count === 0 || ISO_QUANT_FAMILIES[family].parts === 'none')
    return `${base.unit} ${count}`;

  // the largest that is exact, else the largest with three digits
  const exact = units.find((one) => count % one.per === 0);
  if (exact && exact !== base) return `${exact.unit} ${count / exact.per}`;
  const legible = units.find((one) => count / one.per >= 100) ?? base;
  if (legible === base) return `${base.unit} ${count}`;
  return `${legible.unit} ${Math.round(count / legible.per)}`;
};

/**
 * .what = each unit of a family, with its count of the base unit
 */
const getAllUnitsOfFamily = <TFamily extends IsoQuantFamily>(input: {
  family: TFamily;
}): Array<{ unit: IsoQuantUnitOf<TFamily>; per: number }> => {
  const units: Record<string, number> = ISO_QUANT_UNITS[input.family];
  const isUnitOfFamily = (unit: string): unit is IsoQuantUnitOf<TFamily> =>
    Object.keys(units).includes(unit);
  return Object.entries(units).flatMap(([unit, per]) =>
    isUnitOfFamily(unit) ? [{ unit, per }] : [],
  );
};
