import type { ConstraintError, MalfunctionError } from 'helpful-errors';

/**
 * .what = the words of an error, without the `<glyph> <ClassName>: ` that its header has already
 * .why = a class is told once, in the header; a second one on the branch below it says no more
 *
 * .note = an error of any other class keeps its own, since the header does not say it
 */
export const asErrorTextLessClass = (input: {
  text: string;
  headed: typeof ConstraintError | typeof MalfunctionError;
}): string => {
  const prefix = `${input.headed.emoji} ${input.headed.name}: `;
  return input.text.startsWith(prefix)
    ? input.text.slice(prefix.length)
    : input.text;
};
