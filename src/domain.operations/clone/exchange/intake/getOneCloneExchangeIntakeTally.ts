import type { CloneExchangeIntakeRecord } from '@src/domain.objects/CloneExchangeIntakeRecord';

import { asCloneExchangeIntakeDayFileName } from './asCloneExchangeIntakeDayFileName';
import { getOneCloneExchangeIntakeRecordLast } from './getOneCloneExchangeIntakeRecordLast';

/**
 * .what = the counts of a list of records, and its last one
 * .why = the cli reads "how many, how many today, across how many days, and what was last"
 */
export const getOneCloneExchangeIntakeTally = (input: {
  records: CloneExchangeIntakeRecord[];
  today: string;
}): {
  total: number;
  today: number;
  days: number;
  last: { at: string; text: string } | null;
} => {
  const last = getOneCloneExchangeIntakeRecordLast({
    records: input.records,
  });
  return {
    total: input.records.length,
    today: input.records.filter(
      (record) =>
        asCloneExchangeIntakeDayFileName({ at: record.at }) === input.today,
    ).length,
    days: new Set(
      input.records.flatMap((record) => [
        asCloneExchangeIntakeDayFileName({ at: record.at }),
      ]),
    ).size,
    last: last ? { at: last.at, text: last.text } : null,
  };
};
