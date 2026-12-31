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

/**
 * .what = a unit's text → that fact of it; null where it says none, or one that can't be read
 */
export const asMechUnitFieldOfText = (input: {
  field: string;
  text: string;
}): string | null => {
  const [, section = ''] = input.text.split(/^\[X-Rhachet\]$/m);
  const value = new RegExp(`^${input.field}=(.+)$`, 'm').exec(section)?.[1];
  if (value === undefined) return null;
  try {
    return decodeURIComponent(value);
  } catch (error) {
    // a stray `%`, as a hand's edit leaves: it isn't known, so no one may take it for aught
    if (error instanceof URIError) return null;
    throw error;
  }
};
