/**
 * .what = the hint `say` and `get` give when `@self` runs outside any clone
 * .why = both take the address as a positional, so the hint names the clone form with no
 *   flag; `clone boot` names its own `--of`
 */
export const CLONE_SELF_HINT_OUTSIDE =
  'name one with `@:<slug|serial>`; list clones with `rhx clone list`';
