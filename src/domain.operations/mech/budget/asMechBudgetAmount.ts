import { type IsoDuration, toMilliseconds } from 'iso-time';

import { asQuantCount } from '@src/infra/quant/asQuantCount';
import { ISO_QUANT_UNITS, type IsoQuant } from '@src/infra/quant/IsoQuant';

const UNITS = Object.values(ISO_QUANT_UNITS).flatMap((units) =>
  Object.keys(units),
);

/**
 * .what = a budget value → a bare number: milliseconds of a duration, or base units of an amount
 * .why = two values of one key are told apart by size, whatever unit each was written in
 *
 * .note = compare two of one key alone: the number says no unit
 */
export const asMechBudgetAmount = (input: {
  value: IsoDuration | IsoQuant;
}): number => {
  const { value } = input;
  return isIsoQuant(value)
    ? asQuantCount({ quant: value })
    : toMilliseconds(value);
};

const isIsoQuant = (value: IsoDuration | IsoQuant): value is IsoQuant =>
  typeof value === 'string' && UNITS.includes(value.split(' ')[0] ?? '');
