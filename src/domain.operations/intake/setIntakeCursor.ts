import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = set one consumer's cursor to the id it has read through
 * .why = `ack` is the only verb that moves a cursor, and it moves only the one it names
 *
 * .note = written by tmp + rename, so a reader never sees half an id
 */
export const setIntakeCursor = (input: {
  intakeDir: string;
  consumer: string;
  through: string;
}): void => {
  mkdirSync(input.intakeDir, { recursive: true });
  const path = join(input.intakeDir, `cursor.${input.consumer}`);
  const temp = `${path}.tmp.${process.pid}`;
  writeFileSync(temp, `${input.through}\n`);
  renameSync(temp, path);
};
