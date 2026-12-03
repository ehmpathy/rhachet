import { getError, given, then, when } from 'test-fns';

import { assertBrainAuthLoginHasHuman } from './assertBrainAuthLoginHasHuman';

const ask = { email: 'b@example.com', owner: null };

describe('assertBrainAuthLoginHasHuman', () => {
  given('[case1] a human at a terminal', () => {
    when('[t0] the guard runs', () => {
      then('it passes', () => {
        expect(() =>
          assertBrainAuthLoginHasHuman({
            ...ask,
            isStdinTTY: true,
            isStderrTTY: true,
            env: {},
          }),
        ).not.toThrow();
      });
    });
  });

  given('[case2] a clone, even one with a pty (case=6 [t0])', () => {
    when('[t0] the guard runs', () => {
      then(
        'it refuses, and names the exact command for the human',
        async () => {
          const error = await getError(() =>
            assertBrainAuthLoginHasHuman({
              ...ask,
              isStdinTTY: true,
              isStderrTTY: true,
              env: { RHACHET_CLONE_SERIAL: 'serial-a' },
            }),
          );
          expect(error.message).toContain(
            'a mint needs a human to approve it in a browser',
          );
          expect(error.message).toContain(
            'rhx brains auth set --account b@example.com',
          );
          expect(error.message).not.toContain('<email>');
        },
      );
    });
  });

  given('[case3] a pipe, no tty', () => {
    when('[t0] the guard runs', () => {
      then('it refuses', async () => {
        const error = await getError(() =>
          assertBrainAuthLoginHasHuman({
            ...ask,
            isStdinTTY: false,
            isStderrTTY: true,
            env: {},
          }),
        );
        expect(error.message).toContain('stdin is not a terminal');
      });
    });
  });

  given('[case4] a terminal at stdin, but stderr is piped away', () => {
    when('[t0] the guard runs', () => {
      then('it refuses, since the approval url prints on stderr', async () => {
        const error = await getError(() =>
          assertBrainAuthLoginHasHuman({
            ...ask,
            isStdinTTY: true,
            isStderrTTY: false,
            env: {},
          }),
        );
        expect(error.message).toContain('stderr is not a terminal');
      });
    });
  });

  given('[case5] a terminal at stdin and stderr, with stdout piped', () => {
    when('[t0] the guard runs', () => {
      then('it passes: stdout carries only the result', () => {
        expect(() =>
          assertBrainAuthLoginHasHuman({
            ...ask,
            isStdinTTY: true,
            isStderrTTY: true,
            env: {},
          }),
        ).not.toThrow();
      });
    });
  });

  given('[case6] a pipe, for an account under another keyrack owner', () => {
    when('[t0] the guard runs', () => {
      then('the hint carries the owner too', async () => {
        const error = await getError(() =>
          assertBrainAuthLoginHasHuman({
            email: 'b@example.com',
            owner: 'ehmpath',
            isStdinTTY: false,
            isStderrTTY: true,
            env: {},
          }),
        );
        expect(error.message).toContain(
          'rhx brains auth set --account b@example.com --owner ehmpath',
        );
      });
    });
  });
});
