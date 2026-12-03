/**
 * .what = an iso stamp's time of day, as the snapshot holds it: the date kept, the clock masked
 * .why = `.husky/check.timestamps.sh` refuses a raw clock in any tracked `.snap`; the date is what a
 *   reviewer checks by eye, and an explicit assertion beside the snapshot pins the full value
 * .note = a string is masked in place; any other value is masked through its json, so its class
 *   names drop from the snapshot and its fields stay
 */
export const asSnapClockMasked = <T>(input: { value: T }): unknown => {
  // mask a serialized form
  if (typeof input.value === 'string') return asTextClockMasked(input.value);

  // mask any other value through its json
  return JSON.parse(asTextClockMasked(JSON.stringify(input.value)));
};

/**
 * .what = every iso stamp in a text, with its clock and zone replaced by `<clock>`
 * .why = one pattern for each form a snapshot may carry: with or without seconds, millis, a zone
 */
const asTextClockMasked = (text: string): string =>
  text.replace(
    /(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?/g,
    '$1T<clock>',
  );
