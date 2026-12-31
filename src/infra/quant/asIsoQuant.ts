import { ConstraintError } from 'helpful-errors';

import { asIsoQuantRead } from './asIsoQuantRead';
import type { IsoQuant, IsoQuantFamily } from './IsoQuant';

/**
 * .what = an unknown value → the quant it is, of the family asked for; else a refusal with a value
 *   that would fit
 * .why = a value with no unit, or with one of another family, is a guess; so it is refused where it
 *   is read, and its author is shown what to write
 */
export const asIsoQuant = <TFamily extends IsoQuantFamily>(input: {
  value: unknown;
  family: TFamily;
}): IsoQuant<TFamily> => {
  const { quant, lack, fit } = asIsoQuantRead(input);
  if (quant !== null) return quant;
  throw new ConstraintError(`${lack}. write '${fit}'`, {
    value: input.value,
    family: input.family,
    fit,
  });
};
