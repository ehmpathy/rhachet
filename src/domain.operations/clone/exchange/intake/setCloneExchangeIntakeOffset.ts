import { setFileAtomic } from '@src/infra/setFileAtomic';

import { join } from 'node:path';

/**
 * .what = write the byte a transcript was read through, to `offset.<transcript>`
 * .why = the next capture starts there
 * .note = a temp file plus a rename, so a reader never sees a torn offset
 */
export const setCloneExchangeIntakeOffset = (input: {
  intakeDir: string;
  transcript: string;
  byte: number;
  isSkip: boolean;
}): void => {
  setFileAtomic(
    {
      path: join(input.intakeDir, `offset.${input.transcript}`),
      content: `${input.byte}${input.isSkip ? ' skip' : ''}\n`,
    },
    { mode: 0o600 },
  );
};
