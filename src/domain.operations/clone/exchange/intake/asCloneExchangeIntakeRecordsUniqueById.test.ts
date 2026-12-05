import { given, then } from 'test-fns';

import { genSampleCloneExchangeIntakeRecord } from '@src/.test/assets/genSampleCloneExchangeIntakeRecord';

import { asCloneExchangeIntakeRecordsUniqueById } from './asCloneExchangeIntakeRecordsUniqueById';

describe('asCloneExchangeIntakeRecordsUniqueById', () => {
  given('records where one id repeats', () => {
    then('each id is kept once, the first copy, in order', () => {
      const first = genSampleCloneExchangeIntakeRecord({
        id: 'a',
        text: 'first',
      });
      const result = asCloneExchangeIntakeRecordsUniqueById({
        records: [
          first,
          genSampleCloneExchangeIntakeRecord({ id: 'b' }),
          genSampleCloneExchangeIntakeRecord({ id: 'a', text: 'second' }),
        ],
      });
      expect(result.flatMap((record) => [record.id])).toEqual(['a', 'b']);
      expect(result[0]?.text).toEqual('first');
    });
  });

  given('no record', () => {
    then('none is kept', () => {
      expect(asCloneExchangeIntakeRecordsUniqueById({ records: [] })).toEqual(
        [],
      );
    });
  });
});
