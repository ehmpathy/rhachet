import { given, then, when } from 'test-fns';

import { asCloneExchangeIntakeAbsorbedText } from './asCloneExchangeIntakeAbsorbedText';

describe('asCloneExchangeIntakeAbsorbedText', () => {
  given('a first move of a cursor that was never set', () => {
    when('one record is absorbed, and none is left behind', () => {
      then('the was is none yet, and the count is singular', () => {
        const text = asCloneExchangeIntakeAbsorbedText({
          consumer: 'inbox',
          through: 'b',
          was: null,
          now: 'b',
          absorbed: 1,
          behind: 0,
        });
        expect(text).toContain('was = none yet');
        expect(text).toContain('now = b');
        expect(text).toContain('1 record absorbed, 0 behind');
      });
    });
  });

  given('a move of a cursor over many records', () => {
    when('three are absorbed, and one is left behind', () => {
      then('the count is plural', () => {
        const text = asCloneExchangeIntakeAbsorbedText({
          consumer: 'inbox',
          through: 'd',
          was: 'a',
          now: 'd',
          absorbed: 3,
          behind: 1,
        });
        expect(text).toContain('was = a');
        expect(text).toContain('3 records absorbed, 1 behind');
      });
    });
  });
});
