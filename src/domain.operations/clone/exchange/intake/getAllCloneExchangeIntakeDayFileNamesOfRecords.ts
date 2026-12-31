import type { IsoTimeStamp } from 'iso-time';

import type { CloneExchangeIntakeRecord } from '@src/domain.objects/CloneExchangeIntakeRecord';

import { asCloneExchangeIntakeDayFileName } from './asCloneExchangeIntakeDayFileName';

/**
 * .what = the day files a list of records lands in, named by the day the records ARRIVED
 * .why = a cursor walks day files in name order; a record that lands late (a turn read one stop later,
 *   possibly past midnight) must sort after every file a cursor has passed, so the name follows the
 *   arrival, never the turn
 */
export const getAllCloneExchangeIntakeDayFileNamesOfRecords = (input: {
  records: CloneExchangeIntakeRecord[];
  arrivedAt: IsoTimeStamp;
}): string[] =>
  input.records.length
    ? [asCloneExchangeIntakeDayFileName({ at: input.arrivedAt })]
    : [];
