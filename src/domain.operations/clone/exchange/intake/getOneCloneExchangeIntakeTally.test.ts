import { given, then, when } from 'test-fns';

import { genSampleCloneExchangeIntakeRecord } from '@src/.test/assets/genSampleCloneExchangeIntakeRecord';

import { getOneCloneExchangeIntakeTally } from './getOneCloneExchangeIntakeTally';

describe('getOneCloneExchangeIntakeTally', () => {
  given('no record', () => {
    then('every count is zero, and there is no last record', () => {
      expect(
        getOneCloneExchangeIntakeTally({
          records: [],
          today: '2026-12-05.jsonl',
        }),
      ).toEqual({ total: 0, today: 0, days: 0, last: null });
    });
  });

  given('records across two days', () => {
    when('the tally is read', () => {
      then(
        'it counts the total, the day, and the days, and names the last',
        () => {
          const tally = getOneCloneExchangeIntakeTally({
            records: [
              genSampleCloneExchangeIntakeRecord({
                id: 'a',
                at: '2026-12-04T10:00:00.000Z',
              }),
              genSampleCloneExchangeIntakeRecord({
                id: 'b',
                at: '2026-12-05T10:00:00.000Z',
              }),
              genSampleCloneExchangeIntakeRecord({
                id: 'c',
                at: '2026-12-05T11:00:00.000Z',
              }),
            ],
            today: '2026-12-05.jsonl',
          });
          expect(tally).toEqual({
            total: 3,
            today: 2,
            days: 2,
            last: { at: '2026-12-05T11:00:00Z', text: 'c' },
          });
        },
      );
    });
  });
});
