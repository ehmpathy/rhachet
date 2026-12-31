import { asIsoTimeStamp } from 'iso-time';
import { given, then } from 'test-fns';

import { genSampleCloneExchangeIntakeRecord } from '@src/.test/assets/genSampleCloneExchangeIntakeRecord';

import { getAllCloneExchangeIntakeDayFileNamesOfRecords } from './getAllCloneExchangeIntakeDayFileNamesOfRecords';

describe('getAllCloneExchangeIntakeDayFileNamesOfRecords', () => {
  given('no record', () => {
    then('no day file is named', () => {
      expect(
        getAllCloneExchangeIntakeDayFileNamesOfRecords({
          records: [],
          arrivedAt: asIsoTimeStamp('2026-12-05T10:00:00.000Z'),
        }),
      ).toEqual([]);
    });
  });

  given('a record of an earlier day, arrived on a later day', () => {
    then('the day file is named by the arrival', () => {
      expect(
        getAllCloneExchangeIntakeDayFileNamesOfRecords({
          records: [
            genSampleCloneExchangeIntakeRecord({
              id: 'a',
              at: '2026-12-04T23:59:59.000Z',
            }),
          ],
          arrivedAt: asIsoTimeStamp('2026-12-05T00:00:01.000Z'),
        }),
      ).toEqual(['2026-12-05.jsonl']);
    });
  });
});
