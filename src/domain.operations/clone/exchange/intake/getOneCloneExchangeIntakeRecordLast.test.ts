import { given, then } from 'test-fns';

import { genSampleCloneExchangeIntakeRecord } from '@src/.test/assets/genSampleCloneExchangeIntakeRecord';

import { getOneCloneExchangeIntakeRecordLast } from './getOneCloneExchangeIntakeRecordLast';

describe('getOneCloneExchangeIntakeRecordLast', () => {
  given('no record', () => {
    then('there is no last', () => {
      expect(getOneCloneExchangeIntakeRecordLast({ records: [] })).toEqual(
        null,
      );
    });
  });

  given('one record, then many', () => {
    then('the last is the final one', () => {
      const [a, b] = [
        genSampleCloneExchangeIntakeRecord({ id: 'a' }),
        genSampleCloneExchangeIntakeRecord({ id: 'b' }),
      ];
      expect(getOneCloneExchangeIntakeRecordLast({ records: [a] })).toEqual(a);
      expect(getOneCloneExchangeIntakeRecordLast({ records: [a, b] })).toEqual(
        b,
      );
    });
  });
});
