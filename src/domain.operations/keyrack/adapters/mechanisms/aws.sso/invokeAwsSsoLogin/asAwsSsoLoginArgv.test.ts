import { given, then, when } from 'test-fns';

import { asAwsSsoLoginArgv } from './asAwsSsoLoginArgv';

describe('asAwsSsoLoginArgv', () => {
  given('[case1] a profile to log in via the browser', () => {
    when('[t0] the argv is cast', () => {
      then('it asks for the cli default flow, with no device-code flag', () => {
        expect(asAwsSsoLoginArgv({ profileName: 'acme.prod' })).toEqual([
          'sso',
          'login',
          '--profile',
          'acme.prod',
        ]);
      });
    });
  });
});
