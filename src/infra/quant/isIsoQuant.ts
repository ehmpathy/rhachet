import { ISO_QUANT_UNITS, type IsoQuant } from './IsoQuant';

const UNITS = Object.values(ISO_QUANT_UNITS).flatMap((units) =>
  Object.keys(units),
);

/**
 * .what = is it an amount, by the unit it begins with: `MiB 256` is, and `PT5M` is not
 * .why = a budget value and a measured figure are each an amount or a duration, and are read apart here
 */
export const isIsoQuant = (value: unknown): value is IsoQuant =>
  typeof value === 'string' && UNITS.includes(value.split(' ')[0] ?? '');
