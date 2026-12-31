import { given, then } from 'test-fns';

import { getOneCloneExchangeIntakeCursorPath } from './getOneCloneExchangeIntakeCursorPath';

describe('getOneCloneExchangeIntakeCursorPath', () => {
  given('an intake dir and a consumer slug', () => {
    then('the cursor lives in the intake dir, named for the consumer', () => {
      expect(
        getOneCloneExchangeIntakeCursorPath({
          intakeDir: '/clone/.intake',
          consumer: 'inbox',
        }),
      ).toEqual('/clone/.intake/cursor.inbox');
    });
  });
});
