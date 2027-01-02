import { asMechUnitFieldOfText } from './asMechUnitFieldOfText';

/**
 * .what = a unit's text → the worktree it is of; null where it names none, or one that can't be read
 * .why = the way back from `asMechTreeLine`
 */
export const asMechTreeOfUnitText = (input: {
  text: string;
}): string | null => {
  const tree = asMechUnitFieldOfText({ field: 'Tree', text: input.text });
  return tree?.startsWith('/') ? tree : null;
};
