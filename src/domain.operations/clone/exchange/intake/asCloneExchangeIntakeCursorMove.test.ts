import { given, then, when } from 'test-fns';

import { genSampleCloneExchangeIntakeRecord } from '@src/.test/assets/genSampleCloneExchangeIntakeRecord';

import { asCloneExchangeIntakeCursorMove } from './asCloneExchangeIntakeCursorMove';

const records = ['a', 'b', 'c'].flatMap((id) => [
  genSampleCloneExchangeIntakeRecord({ id }),
]);

describe('asCloneExchangeIntakeCursorMove', () => {
  given('three records and a cursor at the first', () => {
    when('the move is through the third', () => {
      then('it is forward, and absorbs two', () => {
        expect(
          asCloneExchangeIntakeCursorMove({ records, was: 'a', through: 'c' }),
        ).toEqual({
          isThroughKept: true,
          isBackward: false,
          isSame: false,
          absorbed: 2,
        });
      });
    });

    when('the move is through the first', () => {
      then('it is the same place, and absorbs naught', () => {
        expect(
          asCloneExchangeIntakeCursorMove({ records, was: 'a', through: 'a' }),
        ).toMatchObject({ isSame: true, isBackward: false, absorbed: 0 });
      });
    });

    when('the move is through an id the intake never kept', () => {
      then('it is no kept id', () => {
        expect(
          asCloneExchangeIntakeCursorMove({ records, was: 'a', through: 'z' })
            .isThroughKept,
        ).toEqual(false);
      });
    });
  });

  given('a cursor at the third', () => {
    when('the move is through the first', () => {
      then('it is backward', () => {
        expect(
          asCloneExchangeIntakeCursorMove({ records, was: 'c', through: 'a' })
            .isBackward,
        ).toEqual(true);
      });
    });
  });

  given('no cursor yet', () => {
    when('the move is through the second', () => {
      then('it absorbs the first two', () => {
        expect(
          asCloneExchangeIntakeCursorMove({ records, was: null, through: 'b' }),
        ).toMatchObject({ isBackward: false, absorbed: 2 });
      });
    });
  });
});
