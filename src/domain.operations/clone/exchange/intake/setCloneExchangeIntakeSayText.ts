import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = record one text a clone's pty wrapper typed into its brain for a `clone say`
 * .why = the capture drops the earliest record of a read whose text matches it, so a said turn never
 *   enters the intake as if the human typed it
 *
 * .note = one json string per line, appended, mode 0600: the ledger keeps what the sender said
 */
export const setCloneExchangeIntakeSayText = (input: {
  intakeDir: string;
  text: string;
}): void => {
  mkdirSync(input.intakeDir, { recursive: true, mode: 0o700 });
  appendFileSync(
    join(input.intakeDir, 'say.ledger'),
    `${JSON.stringify(input.text)}\n`,
    { mode: 0o600 },
  );
};
