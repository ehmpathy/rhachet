/**
 * .what = a fact of ours as a line of a unit's own text, `Tree=/home/…`, whatever is in it
 * .why = a unit outlives whoever wrote it, so what it is of is said in its own file, where no hash has to be
 *   read backwards (F317)
 *
 * .note = systemd reads naught in a section that opens with `X-`. but it joins a line that ends in a
 *   backslash to the next, wherever that is, so one is percent-encoded, as a line break is
 */
export const asMechUnitField = (input: {
  field: string;
  value: string;
}): string =>
  `${input.field}=${input.value
    .replace(/%/g, '%25')
    .replace(/\\/g, '%5C')
    .replace(/\n/g, '%0A')
    .replace(/\r/g, '%0D')}`;
