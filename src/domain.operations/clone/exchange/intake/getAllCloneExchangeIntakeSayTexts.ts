import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asCloneExchangeIntakeJsonOfLine } from './asCloneExchangeIntakeJsonOfLine';
import { getAllCloneExchangeIntakeSayTextsNewest } from './getAllCloneExchangeIntakeSayTextsNewest';

/**
 * .what = the texts a clone's pty wrapper typed into its brain for a `clone say` and no record has used,
 *   oldest first
 * .why = a said turn lands in the transcript as a user turn, so the capture drops the one whose text
 *   matches a ledger record exactly; the wrapper is the one party that knows what it typed
 *
 * .note = the ledger is only appended to; a text a record used is named once in `say.ledger.used`, and
 *   each name there removes one equal text from the ledger's view. only the newest 200 unused texts show
 */
export const getAllCloneExchangeIntakeSayTexts = (input: {
  intakeDir: string;
}): string[] => {
  const texts = getAllCloneExchangeIntakeSayTextsOfLedger({
    path: join(input.intakeDir, 'say.ledger'),
  });
  const used = getAllCloneExchangeIntakeSayTextsOfLedger({
    path: join(input.intakeDir, 'say.ledger.used'),
  });
  return getAllCloneExchangeIntakeSayTextsNewest({
    texts: getAllTextsWithoutUsed({ texts, used }),
  });
};

/**
 * .what = the texts less the used ones; each used text removes one equal text, the oldest first
 */
const getAllTextsWithoutUsed = (input: {
  texts: string[];
  used: string[];
}): string[] =>
  input.used.reduce((left, text) => {
    const index = left.indexOf(text);
    return index < 0 ? left : left.filter((_, at) => at !== index);
  }, input.texts);

/**
 * .what = the texts of one ledger file, in append order; an absent file has none
 *
 * .note = a line that is not json (a torn append) is skipped, and only that fault: any other throw
 *   surfaces, so a real fault never reads as an empty ledger
 */
const getAllCloneExchangeIntakeSayTextsOfLedger = (input: {
  path: string;
}): string[] => {
  if (!existsSync(input.path)) return [];
  return readFileSync(input.path, 'utf8')
    .split('\n')
    .filter((line) => line.trim())
    .flatMap((line) => {
      const text = asCloneExchangeIntakeJsonOfLine({ line });
      return typeof text === 'string' ? [text] : [];
    });
};
