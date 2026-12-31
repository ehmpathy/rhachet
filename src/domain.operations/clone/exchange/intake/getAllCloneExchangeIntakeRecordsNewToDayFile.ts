import type { CloneExchangeIntakeRecord } from '@src/domain.objects/CloneExchangeIntakeRecord';

/**
 * .what = the records that a day file does not yet keep
 * .why = the append writes each id once: a record read twice (a reseed, a retry) lands once
 */
export const getAllCloneExchangeIntakeRecordsNewToDayFile = (input: {
  records: CloneExchangeIntakeRecord[];
  idsKept: Set<string>;
}): CloneExchangeIntakeRecord[] =>
  input.records.filter((record) => !input.idsKept.has(record.id));
