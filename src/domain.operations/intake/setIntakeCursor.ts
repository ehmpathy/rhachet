import { setFileAtomic } from '@src/infra/setFileAtomic';

import { join } from 'node:path';

/**
 * .what = set one consumer's cursor to the id it has read through
 * .why = `ack` is the only verb that moves a cursor, and it moves only the one it names
 *
 * .note = written whole by `setFileAtomic`, so a reader never sees half an id
 */
export const setIntakeCursor = (input: {
  intakeDir: string;
  consumer: string;
  through: string;
}): void =>
  setFileAtomic({
    path: join(input.intakeDir, `cursor.${input.consumer}`),
    content: `${input.through}\n`,
  });
