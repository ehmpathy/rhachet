import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = every consumer's cursor of an intake: the id it has read through, by consumer
 * .why = each consumer reads from its own cursor, so one read never hides a turn from another
 *
 * .note = a cursor sits at `<intake>/cursor.<consumer>` and has one id; an empty file reads as
 *   no id (the consumer has read naught)
 */
export const getAllIntakeCursors = (input: {
  intakeDir: string;
}): Array<{ consumer: string; through: string | null }> => {
  if (!existsSync(input.intakeDir)) return [];
  return readdirSync(input.intakeDir)
    .filter((name) => name.startsWith('cursor.') && !name.includes('.tmp.'))
    .sort()
    .map((name) => {
      const through = readFileSync(join(input.intakeDir, name), 'utf-8').trim();
      return {
        consumer: name.slice('cursor.'.length),
        through: through.length ? through : null,
      };
    });
};
