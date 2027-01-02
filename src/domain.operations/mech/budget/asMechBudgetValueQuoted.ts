import type { IsoDuration } from 'iso-time';

import type { IsoQuant } from '@src/infra/quant/IsoQuant';

/**
 * .what = a budget value, in quotes, as its author wrote it: `'PT5M'`, `'MiB 256'`
 * .why = a fault tells of a value by the very text that the author will look for in the file
 */
export const asMechBudgetValueQuoted = (input: {
  value: IsoDuration | IsoQuant;
}): string =>
  `'${typeof input.value === 'string' ? input.value : JSON.stringify(input.value)}'`;
