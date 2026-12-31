/**
 * .what = a unit's text → the worktree it is of; null where it names none, or one that can't be read
 * .why = the way back from `asMechTreeLine`
 */
export const asMechTreeOfUnitText = (input: {
  text: string;
}): string | null => {
  const [, section = ''] = input.text.split(/^\[X-Rhachet\]$/m);
  const field = /^Tree=(\/.*)$/m.exec(section)?.[1];
  if (field === undefined) return null;
  try {
    return decodeURIComponent(field);
  } catch (error) {
    // a stray `%`, as a hand's edit leaves: whose it is isn't known, so no one may take it for gone
    if (error instanceof URIError) return null;
    throw error;
  }
};
