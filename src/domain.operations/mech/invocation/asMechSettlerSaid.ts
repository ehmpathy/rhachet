import { asMechLineText } from '@src/domain.operations/mech/text/asMechLineText';

/**
 * .what = all that a settler says to its gate: a text for a person; and after a NUL, a line per job that it
 *   hands back
 * .why = that gate waits till its settler is over, and so does whoever called. so what may take seconds, and no
 *   caller needs, is handed to one that no one waits on
 *
 * .note = `parts_of` in the gate's `settle.rs` takes the two apart again, and a test of each has the same words
 */
export const asMechSettlerSaid = (input: {
  text: string;
  handed: { keepers: string[]; ledger: 'due' | 'not-due' };
}): string => {
  const { text, handed } = input;
  const lines = [
    ...Array.from(handed.keepers, (skill) =>
      asMechLineText({ fields: ['kills', skill] }),
    ),
    ...(handed.ledger === 'due'
      ? [asMechLineText({ fields: ['ledger'] })]
      : []),
  ];
  return lines.length > 0 ? `${text}\0${lines.join('')}` : text;
};
