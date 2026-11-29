import { setFileAtomic } from '@src/infra/setFileAtomic';

import { join } from 'node:path';
import { getAllIntakeCursors } from './getAllIntakeCursors';
import { getAllIntakeEntries } from './getAllIntakeEntries';

/**
 * .what = the outcome of one ack: the cursor moved, stayed where it was, or was refused
 */
export type IntakeCursorOutcome =
  | { kind: 'moved'; from: string | null }
  | { kind: 'unmoved'; from: string }
  | { kind: 'refused'; reason: 'no-entry' };

/**
 * .what = move one consumer's cursor to the id it has read through, forward only
 * .why = `ack` is the only verb that moves a cursor; the rules of the move live here, so no caller
 *   can set a cursor to an id the intake lacks, or move one back
 *
 * .note = an id the intake has no entry of is refused, and naught is written
 * .note = an id at or behind the cursor moves naught, since a cursor never goes back
 * .note = written whole by `setFileAtomic`, so a reader never sees half an id
 */
export const setIntakeCursor = (input: {
  intakeDir: string;
  consumer: string;
  through: string;
}): IntakeCursorOutcome => {
  // the id must name an entry the intake has
  const { entries } = getAllIntakeEntries({ intakeDir: input.intakeDir });
  if (!entries.some((entry) => entry.id === input.through))
    return { kind: 'refused', reason: 'no-entry' };

  // a cursor never goes back
  const from =
    getAllIntakeCursors({ intakeDir: input.intakeDir }).find(
      (one) => one.consumer === input.consumer,
    )?.through ?? null;
  if (from !== null && input.through <= from) return { kind: 'unmoved', from };

  // the move
  setFileAtomic({
    path: join(input.intakeDir, `cursor.${input.consumer}`),
    content: `${input.through}\n`,
  });
  return { kind: 'moved', from };
};
