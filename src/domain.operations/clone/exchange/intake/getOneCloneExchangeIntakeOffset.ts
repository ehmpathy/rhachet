import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asCloneExchangeIntakeOffsetOfText } from './asCloneExchangeIntakeOffsetOfText';

/**
 * .what = the byte a transcript was read through, from `offset.<transcript>`
 * .why = each capture starts where the last ended, so a stop reads only new bytes
 *
 * .note = an absent or unreadable offset is byte 0, so a first capture reads from the start
 * .note = `isSkip` marks an offset inside a line longer than the read bound, which the next chunk drops
 */
export const getOneCloneExchangeIntakeOffset = (input: {
  intakeDir: string;
  transcript: string;
}): { byte: number; isSkip: boolean } => {
  const path = join(input.intakeDir, `offset.${input.transcript}`);
  if (!existsSync(path)) return { byte: 0, isSkip: false };
  return asCloneExchangeIntakeOffsetOfText({
    text: readFileSync(path, 'utf8'),
  });
};
