import { asErrorHeadline } from './asErrorHeadline';

/**
 * .what = an error → its first line, with its class and without its glyph: `ConstraintError: boot.yml has invalid yaml`
 * .why = the class says who can mend it, so it stays wherever the error is told (`rule.require.unabridged-error-prefix`).
 *   the glyph goes, since the line sits within a sentence or a tree that has its own
 */
export const asErrorHeadlineLessGlyph = (input: { error: Error }): string =>
  asErrorHeadline(input).replace(/^\S+ (?=\w*Error: )/, '');
