import { MalfunctionError } from 'helpful-errors';
import { given, then, when } from 'test-fns';

import { asAwsSsoLoginPollerFaultError } from './asAwsSsoLoginPollerFaultError';

describe('asAwsSsoLoginPollerFaultError', () => {
  given('[case1] a browser login whose poller aborts', () => {
    when('[t0] the fault is cast', () => {
      const error = asAwsSsoLoginPollerFaultError({
        profileName: 'acme.prod',
        fault: new Error('The operation was aborted'),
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
          reason: 'The operation was aborted',
          output: expect.stringContaining('SSO authorization page'),
        });
      });

      then('its hint names the retry and the login to run by hand', () => {
        expect(error.metadata?.['hint']).toContain('retry the keyrack command');
        expect(error.metadata?.['hint']).toContain(
          'run the login by hand to see the fault: aws sso login --profile acme.prod',
        );
      });

      then('the message a human reads matches snapshot', () => {
        expect(error.metadata?.['hint']).toMatchSnapshot();
      });
    });
  });
});
