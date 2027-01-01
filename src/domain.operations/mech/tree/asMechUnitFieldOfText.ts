/**
 * .what = a unit's text → one fact of ours in it; null where it says none, or one that can't be read
 * .why = the way back from `asMechUnitField`: a unit says by itself what it is of (F317)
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
