import type { CloneExchangeIntakeRecord } from '@src/domain.objects/CloneExchangeIntakeRecord';

/**
 * .what = the records a consumer has not yet absorbed, oldest first
 * .why = each consumer sees each human turn once, past its own cursor
 *
 * .note = no cursor reads every kept record, per nheuron's intake contract for a new consumer (F2)
 * .note = a cursor whose record the intake no longer keeps (a pruned day) reads every kept record:
 *   every kept record is younger than the prune, so none of them was absorbed
 */
export const getAllCloneExchangeIntakeRecordsPastCursor = (input: {
  records: CloneExchangeIntakeRecord[];
  cursor: string | null;
}): CloneExchangeIntakeRecord[] => {
  // a new consumer reads all
  if (!input.cursor) return input.records;

  // past the absorbed record, else all
  const index = input.records.findIndex((record) => record.id === input.cursor);
  if (index < 0) return input.records;
  return input.records.slice(index + 1);
};
