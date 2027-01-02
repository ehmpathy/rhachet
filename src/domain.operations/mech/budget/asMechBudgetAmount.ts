import { type IsoDuration, toMilliseconds } from 'iso-time';

import { asQuantCount } from '@src/infra/quant/asQuantCount';
import type { IsoQuant } from '@src/infra/quant/IsoQuant';
import { isIsoQuant } from '@src/infra/quant/isIsoQuant';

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
