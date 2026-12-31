import { given, then, when } from 'test-fns';

import { genSampleCloneExchangeIntakeRecord } from '@src/.test/assets/genSampleCloneExchangeIntakeRecord';

import { getAllCloneExchangeIntakeRecordsNewToDayFile } from './getAllCloneExchangeIntakeRecordsNewToDayFile';

const records = ['a', 'b'].flatMap((id) => [
  genSampleCloneExchangeIntakeRecord({ id }),
]);

describe('getAllCloneExchangeIntakeRecordsNewToDayFile', () => {
  given('two records', () => {
    when('the day file keeps neither', () => {
      then('both are new', () => {
        expect(
          getAllCloneExchangeIntakeRecordsNewToDayFile({
            records,
            idsKept: new Set(),
          }),
        ).toEqual(records);
      });
    });

    when('the day file keeps one', () => {
      then('only the other is new', () => {
        const result = getAllCloneExchangeIntakeRecordsNewToDayFile({
          records,
          idsKept: new Set(['a']),
        });
        expect(result.flatMap((record) => [record.id])).toEqual(['b']);
      });
    });

    when('the day file keeps both', () => {
      then('none is new', () => {
        expect(
          getAllCloneExchangeIntakeRecordsNewToDayFile({
            records,
            idsKept: new Set(['a', 'b']),
          }),
        ).toEqual([]);
      });
    });
  });
});
