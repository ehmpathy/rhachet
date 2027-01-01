import { asMechUnitField } from './asMechUnitField';

/**
 * .what = the line of a unit's own text that says which worktree it is of
 * .why = an init takes away what a gone worktree left, and no path can be read back out of a hash (F317)
 */
export const asMechTreeLine = (input: { tree: string }): string =>
  asMechUnitField({ field: 'Tree', value: input.tree });
