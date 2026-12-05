import { join } from 'node:path';

/**
 * .what = the file that keeps one consumer's cursor
 * .why = one name for the path, so the cursor read, the cursor write, and the cursor lock agree on it
 */
export const getOneCloneExchangeIntakeCursorPath = (input: {
  intakeDir: string;
  consumer: string;
}): string => join(input.intakeDir, `cursor.${input.consumer}`);
