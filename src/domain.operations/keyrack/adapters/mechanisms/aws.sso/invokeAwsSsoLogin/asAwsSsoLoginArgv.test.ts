import { given, then, when } from 'test-fns';

import { asAwsSsoLoginArgv } from './asAwsSsoLoginArgv';

const TEST_CASES = [
  {
    description: 'a box that can open a browser',
    given: { profileName: 'acme.prod', flow: 'browser' },
    expected: ['sso', 'login', '--profile', 'acme.prod'],
  },
  {
    description: 'a box with no browser',
    given: { profileName: 'acme.prod', flow: 'device-code' },
    expected: [
      'sso',
      'login',
      '--profile',
      'acme.prod',
      '--use-device-code',
      '--no-browser',
    ],
  },
] as const;

describe('asAwsSsoLoginArgv', () => {
  TEST_CASES.map((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the argv is cast', () => {
        then('it asks for the flow the box can do', () => {
          expect(asAwsSsoLoginArgv(thisCase.given)).toEqual(thisCase.expected);
        });
      });
    }),
  );
});
