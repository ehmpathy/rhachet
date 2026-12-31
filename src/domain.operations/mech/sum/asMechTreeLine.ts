/**
 * .what = the line of a unit's own text that says which worktree it is of
 * .why = an init takes away what a gone worktree left, and no path can be read back out of a hash (F317)
 *
 * .note = systemd reads naught in a section that opens with `X-`. but it joins a line that ends in a
 *   backslash to the next, wherever that is, so one is percent-encoded, as a line break is
 */
export const asMechTreeLine = (input: { tree: string }): string =>
  `Tree=${input.tree
    .replace(/%/g, '%25')
    .replace(/\\/g, '%5C')
    .replace(/\n/g, '%0A')
    .replace(/\r/g, '%0D')}`;
