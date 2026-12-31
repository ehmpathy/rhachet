import { given, then, when } from 'test-fns';

import { genSampleCloneExchangeIntakeRecord } from '@src/.test/assets/genSampleCloneExchangeIntakeRecord';

import { getAllCloneExchangeIntakeRecordsWithoutSayTexts } from './getAllCloneExchangeIntakeRecordsWithoutSayTexts';

const genRecord = (id: string, text: string) =>
  genSampleCloneExchangeIntakeRecord({ id, text, session: 's1' });

describe('getAllCloneExchangeIntakeRecordsWithoutSayTexts', () => {
  given('records and a ledger of said texts', () => {
    const records = [
      genRecord('a', 'typed by the human'),
      genRecord('b', 'said by a peer'),
      genRecord('c', 'said by a peer'),
    ];

    when('one ledger text matches two records', () => {
      const result = getAllCloneExchangeIntakeRecordsWithoutSayTexts({
        records,
        texts: ['said by a peer'],
      });

      then('the ledger text drops one record only', () => {
        expect(result.records.flatMap((record) => [record.id])).toEqual([
          'a',
          'c',
        ]);
      });

      then('the ledger text is consumed', () => {
        expect(result.textsLeft).toEqual([]);
      });
    });

    when('a ledger text matches no record', () => {
      const result = getAllCloneExchangeIntakeRecordsWithoutSayTexts({
        records,
        texts: ['a say whose turn has not landed'],
      });

      then('every record is kept', () => {
        expect(result.records).toEqual(records);
      });

      then(
        'the ledger text stays, since its turn may land at a later read',
        () => {
          expect(result.textsLeft).toEqual(['a say whose turn has not landed']);
        },
      );
    });

    when(
      'the ledger text differs from the record only by an edge space',
      () => {
        const result = getAllCloneExchangeIntakeRecordsWithoutSayTexts({
          records: [genRecord('a', 'hello there')],
          texts: ['  hello there\n'],
        });

        then(
          'it still matches, since the brain-cli trims what it records',
          () => {
            expect(result.records).toEqual([]);
            expect(result.textsLeft).toEqual([]);
          },
        );
      },
    );

    when('the ledger is empty', () => {
      const result = getAllCloneExchangeIntakeRecordsWithoutSayTexts({
        records,
        texts: [],
      });

      then('every record is kept', () => {
        expect(result.records).toEqual(records);
      });
    });
  });
});
