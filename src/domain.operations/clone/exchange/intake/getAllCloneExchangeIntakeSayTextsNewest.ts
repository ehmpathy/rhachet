/** the most say texts the ledger keeps */
const SAY_TEXTS_KEPT = 200;

/**
 * .what = the newest say texts the ledger keeps in view, oldest first
 * .why = a text no turn ever matched is a say the brain-cli dropped; the 200-text keep leaves it out of
 *   view in time, so it is no trap for a human who later types the same words
 */
export const getAllCloneExchangeIntakeSayTextsNewest = (input: {
  texts: string[];
}): string[] => input.texts.slice(-SAY_TEXTS_KEPT);
