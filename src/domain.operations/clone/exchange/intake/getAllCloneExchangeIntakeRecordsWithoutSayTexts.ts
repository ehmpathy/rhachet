import type { CloneExchangeIntakeRecord } from '@src/domain.objects/CloneExchangeIntakeRecord';

/**
 * .what = the records that no say-ledger text accounts for, and the ledger texts used and left
 * .why = a `clone say` turn is a user turn in the transcript, yet no human typed it; each ledger text
 *   drops one record whose text equals it, once, so an exact match needs no time window
 *
 * .note = texts compare after a trim, since the brain-cli trims what it records
 * .note = a text drops the earliest equal record of the read. when a human's earlier turn and a said turn
 *   of identical words land in one read, the older record drops and the newer stays; the edge is
 *   accepted, since the two are the same words and the consumer reads the same text either way
 * .note = a ledger text no record matches stays on the ledger, since its turn may land at a later read
 */
export const getAllCloneExchangeIntakeRecordsWithoutSayTexts = (input: {
  records: CloneExchangeIntakeRecord[];
  texts: string[];
}): {
  records: CloneExchangeIntakeRecord[];
  textsUsed: string[];
  textsLeft: string[];
} => {
  let textsLeft = input.texts;
  let textsUsed: string[] = [];
  const records = input.records.filter((record) => {
    const index = textsLeft.findIndex(
      (text) => text.trim() === record.text.trim(),
    );
    if (index < 0) return true;
    // .note = deliberate mutation — a local, consumed once per match
    textsUsed = [...textsUsed, textsLeft[index]!];
    textsLeft = textsLeft.filter((_, at) => at !== index);
    return false;
  });
  return { records, textsUsed, textsLeft };
};
