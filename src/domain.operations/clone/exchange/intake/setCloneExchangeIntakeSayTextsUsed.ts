import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { asCloneExchangeIntakeJsonl } from './asCloneExchangeIntakeJsonl';

/**
 * .what = record the say texts a capture matched to a record, beside the say ledger
 * .why = the ledger is only ever appended to, by the socket server, so no rewrite can clobber a say
 *   that lands mid-capture; a used text is struck off by its own append-only file instead
 *
 * .note = a reader subtracts each used text once from the ledger (`getAllCloneExchangeIntakeSayTexts`)
 * .note = the one writer is the capture, under the clone's lock, so this file sees no concurrent append
 */
export const setCloneExchangeIntakeSayTextsUsed = (input: {
  intakeDir: string;
  texts: string[];
}): void => {
  if (!input.texts.length) return;
  appendFileSync(
    join(input.intakeDir, 'say.ledger.used'),
    asCloneExchangeIntakeJsonl({ values: input.texts }),
    { mode: 0o600 },
  );
};
