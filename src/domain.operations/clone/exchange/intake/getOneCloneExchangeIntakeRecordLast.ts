import type { CloneExchangeIntakeRecord } from '@src/domain.objects/CloneExchangeIntakeRecord';

/**
 * .what = the last record of a list, or null when the list is empty
 */
export const getOneCloneExchangeIntakeRecordLast = (input: {
  records: CloneExchangeIntakeRecord[];
}): CloneExchangeIntakeRecord | null =>
  input.records[input.records.length - 1] ?? null;
