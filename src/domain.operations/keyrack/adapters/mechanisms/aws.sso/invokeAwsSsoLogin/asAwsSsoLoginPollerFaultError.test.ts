import { MalfunctionError } from 'helpful-errors';
import { given, then, when } from 'test-fns';

import { asAwsSsoLoginPollerFaultError } from './asAwsSsoLoginPollerFaultError';

const TEST_CASES = [
  {
    description: 'a headless box, whose poller fails a signal',
    given: { flow: 'device-code' as const, fault: 'kill EPERM' },
    expected: {
      hint: 'run the login by hand to see the fault: aws sso login --profile acme.prod --use-device-code --no-browser',
    },
  },
  {
    description: 'a box where a browser can open, whose poller aborts',
    given: { flow: 'browser' as const, fault: 'The operation was aborted' },
    expected: {
      hint: 'run the login by hand to see the fault: aws sso login --profile acme.prod',
    },
  },
];

describe('asAwsSsoLoginPollerFaultError', () => {
  TEST_CASES.map((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the fault is cast', () => {
        const error = asAwsSsoLoginPollerFaultError({
          profileName: 'acme.prod',
          flow: thisCase.given.flow,
          fault: new Error(thisCase.given.fault),
          output: 'Attempting to automatically open the SSO authorization page',
        });

        then('it is a MalfunctionError, since the system must fix it', () => {
          expect(error).toBeInstanceOf(MalfunctionError);
          expect(error.message).toContain(
            'the aws cli poller faulted after it spawned',
          );
        });

        then('it carries the reason and the poller output', () => {
          expect(error.metadata).toMatchObject({
            profileName: 'acme.prod',
            reason: thisCase.given.fault,
            output: expect.stringContaining('SSO authorization page'),
          });
        });

        then('its hint names the retry and the login to run by hand', () => {
          expect(error.metadata?.['hint']).toContain(
            'retry the keyrack command',
          );
          expect(error.metadata?.['hint']).toContain(thisCase.expected.hint);
        });

        then('the message a human reads matches snapshot', () => {
          expect(error.metadata?.['hint']).toMatchSnapshot();
        });
      });
    }),
  );
});
