import { MalfunctionError } from 'helpful-errors';

import { asErrorHeadlineLessGlyph } from '@src/infra/errors/asErrorHeadlineLessGlyph';

/**
 * .what = why systemd or the disk refused, in one line: the error's own first one, and what systemd itself said,
 *   where it did
 * .why = an init tells of it and goes on, so what it tells is all that a person has to go by
 *
 * .note = the error's class stays, since it says who can mend it. its glyph goes, since this is a line within a tree
 */
export const asMechLackText = (input: { error: Error }): string => {
  const { error } = input;
  const stderr: unknown =
    error instanceof MalfunctionError ? error.metadata?.['stderr'] : null;
  const said = typeof stderr === 'string' && stderr !== '' ? `, ${stderr}` : '';
  return `${asErrorHeadlineLessGlyph({ error })}${said}`;
};
