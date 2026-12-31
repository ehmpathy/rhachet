import { UnexpectedCodePathError } from 'helpful-errors';

import { ISO_QUANT_UNITS, type IsoQuant } from './IsoQuant';

/** each unit of every family, with its count of the base unit; no unit is in two families */
const COUNT_PER_UNIT: Record<string, number> = Object.assign(
  {},
  ...Object.values(ISO_QUANT_UNITS),
);

/**
 * .what = a quant → its count in its family's base unit: `'MiB 256'` → 268435456
 * .why = the kernel, and each comparison, takes a bare number; so the unit is dropped here alone
 *
 * .note = a part of a byte is dropped, so a limit is never above what was written
 */
export const asQuantCount = (input: { quant: IsoQuant }): number => {
  const [unit = '', digits = ''] = input.quant.split(' ');
  const per = COUNT_PER_UNIT[unit];
  const amount = Number(digits);
  if (per === undefined || digits === '' || Number.isNaN(amount))
    throw new UnexpectedCodePathError('a quant with no count', {
      quant: input.quant,
    });
  if (unit === 'CORE') return amount;
  return Math.floor(amount * per);
};
