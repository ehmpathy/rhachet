import {
  ISO_QUANT_FAMILIES,
  ISO_QUANT_UNITS,
  type IsoQuant,
  type IsoQuantFamily,
} from './IsoQuant';

/** one unit, one space, and a plain decimal: no sign, no exponent */
const QUANT_SHAPE = /^(\S+) (\d+(?:\.\d+)?)$/;

/**
 * .what = an unknown value → the quant it is, of the family asked for; or why it is none, with a value
 *   that would fit
 * .why = a file has many values, and one that is wrong has to leave its peers read; so this one never
 *   throws. `asIsoQuant` is the one for a value alone
 */
export const asIsoQuantRead = <TFamily extends IsoQuantFamily>(input: {
  value: unknown;
  family: TFamily;
}):
  | { quant: IsoQuant<TFamily>; lack: null; fit: null }
  | { quant: null; lack: string; fit: string } => {
  const { value, family } = input;
  const lack = getOneLackOfQuant({ value, family });
  if (lack === null && isIsoQuantShaped<TFamily>(value))
    return { quant: value, lack: null, fit: null };
  return {
    quant: null,
    lack: `${JSON.stringify(value)} is no amount of ${family}: ${lack}`,
    fit: getOneQuantThatFits({ value, family }),
  };
};

/**
 * .what = why a value is no quant of a family, or null where it is one
 */
const getOneLackOfQuant = (input: {
  value: unknown;
  family: IsoQuantFamily;
}): string | null => {
  const { value, family } = input;
  if (typeof value === 'number') return 'it has no unit';
  if (typeof value !== 'string') return 'it is not text';

  // read the two parts
  const [, unit, digits] = QUANT_SHAPE.exec(value) ?? [];
  if (unit === undefined || digits === undefined)
    return /^\s*\d+(\.\d+)?\s*$/.test(value)
      ? 'it has no unit'
      : 'it has to be a unit, a space, and a number';

  // the unit is one of the family's
  const units: Record<string, number> = ISO_QUANT_UNITS[family];
  const per = Object.keys(units).includes(unit) ? units[unit] : undefined;
  if (per === undefined) {
    const names = Object.keys(units);
    return names.length === 1
      ? `its unit is not ${names[0]}`
      : `its unit is none of ${names.join(', ')}`;
  }

  // the amount is one the family has
  const amount = Number(digits);
  const { least, parts } = ISO_QUANT_FAMILIES[family];
  if (amount === 0 && least === 'above-zero') return 'it has to be above zero';
  if (parts === 'none' && !Number.isInteger(amount))
    return 'it has to be a whole number';
  if (amount * per > Number.MAX_SAFE_INTEGER)
    return 'it is more than can be counted';

  // a size of less than one byte would count as none
  if (family === 'B' || family === 'B/s')
    if (amount > 0 && amount * per < 1) return 'it is less than one byte';
  return null;
};

/**
 * .what = whether a value has the shape of a quant; which family is asked before
 */
const isIsoQuantShaped = <TFamily extends IsoQuantFamily>(
  value: unknown,
): value is IsoQuant<TFamily> =>
  typeof value === 'string' && QUANT_SHAPE.test(value);

/**
 * .what = the value its author likely meant: their own number, with the unit of the family that is
 *   nearest to what they wrote; or the family's sample, where no number of theirs fits
 */
const getOneQuantThatFits = (input: {
  value: unknown;
  family: IsoQuantFamily;
}): string => {
  const { family } = input;
  const { sample } = ISO_QUANT_FAMILIES[family];
  const text = String(input.value);
  const digits = /\d+(?:\.\d+)?/.exec(text)?.[0];
  if (digits === undefined || text.includes('-')) return sample;

  // `256mb`, `MB 256`, and `256 M` each meant the unit that starts with that letter
  const letter = /[a-z]/i.exec(text)?.[0]?.toLowerCase();
  const unitMeant = Object.keys(ISO_QUANT_UNITS[family]).find(
    (unit) => unit[0]?.toLowerCase() === letter,
  );
  const unit = unitMeant ?? sample.split(' ')[0];
  const fit = `${unit} ${digits}`;
  return getOneLackOfQuant({ value: fit, family }) === null ? fit : sample;
};
