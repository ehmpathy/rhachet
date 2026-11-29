const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/**
 * .what = the arrival instant, in ms, an intake id encodes in its first 10 chars; null where the
 *   id is of another shape
 * .why = a capture casts each new id past the last one the intake has, so the ids stay in arrival
 *   order on a clock that steps back
 */
export const asIntakeArrivalMsOfId = (input: { id: string }): number | null => {
  const time = input.id.slice(0, 10);
  if (time.length !== 10) return null;
  const digits = [...time].flatMap((char) => [CROCKFORD.indexOf(char)]);
  if (digits.some((digit) => digit < 0)) return null;
  return digits.reduce((sum, digit) => sum * 32 + digit, 0);
};
