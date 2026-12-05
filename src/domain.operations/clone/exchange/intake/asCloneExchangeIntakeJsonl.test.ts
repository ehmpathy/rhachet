import { given, then, when } from 'test-fns';

import { asCloneExchangeIntakeJsonl } from './asCloneExchangeIntakeJsonl';

describe('asCloneExchangeIntakeJsonl', () => {
  given('values of a record shape and a text shape', () => {
    when('they are written as json lines', () => {
      then('each value is one line, ended by a newline', () => {
        expect(
          asCloneExchangeIntakeJsonl({ values: [{ id: 'a' }, 'two\nlines'] }),
        ).toEqual('{"id":"a"}\n"two\\nlines"\n');
      });
    });
  });

  given('no value', () => {
    then('the text is empty', () => {
      expect(asCloneExchangeIntakeJsonl({ values: [] })).toEqual('');
    });
  });
});
