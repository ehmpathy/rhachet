import { ConstraintError } from 'helpful-errors';
import { given, then, when } from 'test-fns';

import { createSsoTimeoutError, isSsoTimeout } from './withSsoTimeout';

describe('withSsoTimeout', () => {
  given('isSsoTimeout', () => {
    when('[t0] output contains "timed out"', () => {
      then('returns true', () => {
        expect(isSsoTimeout('Connection timed out')).toBe(true);
        expect(isSsoTimeout('request timed out waiting')).toBe(true);
      });
    });

    when('[t1] output contains "authorization...expired"', () => {
      then('returns true', () => {
        expect(
          isSsoTimeout(
            'The pending authorization to retrieve an SSO token has expired.',
          ),
        ).toBe(true);
        expect(isSsoTimeout('authorization request expired')).toBe(true);
      });
    });

    when('[t2] output contains "authorization request"', () => {
      then('returns true', () => {
        expect(isSsoTimeout('authorization request failed')).toBe(true);
      });
    });

    when('[t2.1] the device code expired before approval', () => {
      then('returns true', () => {
        expect(
          isSsoTimeout(
            'An error occurred (ExpiredTokenException) when calling the CreateToken operation: Device code has expired',
          ),
        ).toBe(true);
      });
    });

    when('[t3] output does not match timeout patterns', () => {
      then('returns false', () => {
        expect(isSsoTimeout('network error')).toBe(false);
        expect(isSsoTimeout('invalid credentials')).toBe(false);
        expect(isSsoTimeout('Successfully logged in')).toBe(false);
      });
    });
  });

  given('createSsoTimeoutError', () => {
    when('[t0] called without meta', () => {
      then('emits treestruct to stderr and returns ConstraintError', () => {
        // capture stderr
        const stderrChunks: string[] = [];
        const originalStderr = console.error;
        console.error = (msg: string) => stderrChunks.push(msg);

        try {
          const error = createSsoTimeoutError();

          // verify error type and content
          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain('aws sso login timed out');
          expect(error.message).toContain('run: rhx keyrack unlock');

          // verify treestruct stderr output
          expect(stderrChunks.join('\n')).toMatchSnapshot();
        } finally {
          console.error = originalStderr;
        }
      });
    });

    when('[t1] called with meta', () => {
      then('includes meta in error', () => {
        const stderrChunks: string[] = [];
        const originalStderr = console.error;
        console.error = (msg: string) => stderrChunks.push(msg);

        try {
          const error = createSsoTimeoutError({
            profileName: 'test-profile',
            exitCode: 255,
          });

          expect(
            (error as unknown as { metadata: { profileName: string } }).metadata
              .profileName,
          ).toBe('test-profile');
          expect(
            (error as unknown as { metadata: { exitCode: number } }).metadata
              .exitCode,
          ).toBe(255);
        } finally {
          console.error = originalStderr;
        }
      });
    });

    when('[t3] called with a rerun', () => {
      then('the fix and the hint name that exact command', () => {
        const stderrChunks: string[] = [];
        const originalStderr = console.error;
        console.error = (msg: string) => stderrChunks.push(msg);

        try {
          const error = createSsoTimeoutError({
            rerun: 'rhx keyrack unlock --owner sponsor --env prod',
          });

          expect(error.message).toContain(
            'run: rhx keyrack unlock --owner sponsor --env prod',
          );
          expect(stderrChunks.join('\n')).toContain(
            'fix: re-run, then approve the fresh code',
          );
          // the command sits alone on its own line, under the fix
          expect(stderrChunks.join('\n')).toContain(
            '      └─ rhx keyrack unlock --owner sponsor --env prod\n',
          );
        } finally {
          console.error = originalStderr;
        }
      });
    });

    when('[t4] called with the output of a device-code login', () => {
      then('the status line names the code that expired', () => {
        const stderrChunks: string[] = [];
        const originalStderr = console.error;
        console.error = (msg: string) => stderrChunks.push(msg);

        try {
          createSsoTimeoutError({
            output: [
              'Browser will not be automatically opened.',
              'Please visit the following URL:',
              '',
              'https://device.sso.us-east-1.amazonaws.com/',
              '',
              'Then enter the code:',
              '',
              'BPPH-FGHL',
              '',
            ].join('\n'),
          });
          expect(stderrChunks.join('\n')).toContain(
            'no one approved device code BPPH-FGHL in time; it has expired',
          );
        } finally {
          console.error = originalStderr;
        }
      });
    });

    when('[t5] called for a device code that still lives', () => {
      then(
        'the tree names the code and its last good minute, and asks for an approval of it',
        () => {
          const stderrChunks: string[] = [];
          const originalStderr = console.error;
          console.error = (msg: string) => stderrChunks.push(msg);

          try {
            const error = createSsoTimeoutError({
              rerun: 'rhx keyrack unlock --env test --key AWS_PROFILE',
              userCode: 'BPPH-FGHL',
              lastGoodAt: '2027-01-01T10:08:00.000Z',
            });

            // the minute prints in the zone of the box, so the snapshot masks it
            const tree = stderrChunks
              .join('\n')
              .replace(/\d{2}:\d{2} [A-Z][A-Za-z0-9+\-:]*/g, '__HH:MM__');
            expect(tree).toContain(
              'no one approved device code BPPH-FGHL in time',
            );
            expect(tree).toContain('the code stays good until __HH:MM__');
            expect(tree).toContain(
              'fix: approve code BPPH-FGHL before that minute, then re-run',
            );
            expect(tree).not.toContain('fresh code');
            expect(error.message).toMatch(
              /approve code BPPH-FGHL before \d{2}:\d{2} \S+, then run: rhx keyrack unlock --env test --key AWS_PROFILE/,
            );
            expect(tree).toMatchSnapshot();
          } finally {
            console.error = originalStderr;
          }
        },
      );
    });

    when('[t6] called for a device code that expired', () => {
      then('the tree names the dead code and asks for a fresh one', () => {
        const stderrChunks: string[] = [];
        const originalStderr = console.error;
        console.error = (msg: string) => stderrChunks.push(msg);

        try {
          createSsoTimeoutError({
            rerun: 'rhx keyrack unlock --env test --key AWS_PROFILE',
            output: [
              'Browser will not be automatically opened.',
              'Please visit the following URL:',
              '',
              'https://device.sso.us-east-1.amazonaws.com/',
              '',
              'Then enter the code:',
              '',
              'BPPH-FGHL',
              '',
            ].join('\n'),
          });
          const tree = stderrChunks.join('\n');
          expect(tree).toContain(
            'no one approved device code BPPH-FGHL in time; it has expired',
          );
          expect(tree).toMatchSnapshot();
        } finally {
          console.error = originalStderr;
        }
      });
    });

    /**
     * .what = the aws cli's exit code reaches a human on the RENDERED MESSAGE, under the name
     *   `exitCode`
     *
     * 🚨 .why the message and not `.metadata` = `helpful-errors` reserves `code`, and strips it in
     *   TWO separate calls — `omit(metadata, ['cause', 'code'])` in the constructor, before
     *   `fullMessage` is built, and `omit(raw, ['code'])` in the `.metadata` getter. so a metadata
     *   assertion alone passes while the message silently omits the field, and a future reserved-key
     *   addition could drop one strip without the other. the message is the channel a human reads,
     *   and `asCliErrorJson` projects the same `.metadata` a machine reads
     *
     * ⚠️ .note = DOGFOOD: rename `exitCode` back to `code` at either `setupAwsSsoProfile.ts` throw
     *   site (or here) and `[t2]` reddens — the number vanishes from the message entirely
     */
    when('[t2] called with an exit code', () => {
      then('the RENDERED MESSAGE carries it under `exitCode`', () => {
        const originalStderr = console.error;
        console.error = () => undefined;

        try {
          const error = createSsoTimeoutError({
            profileName: 'test-profile',
            exitCode: 255,
          });

          expect(error.message).toContain('exitCode');
          expect(error.message).toContain('255');
        } finally {
          console.error = originalStderr;
        }
      });

      then('`code` would NOT survive — the reserved-key footgun', () => {
        const originalStderr = console.error;
        console.error = () => undefined;

        try {
          const error = createSsoTimeoutError({ code: 255 });

          // neither channel carries it: the constructor strips it before `fullMessage`, and the
          // getter strips it again. this asserts the LIBRARY behavior the rename exists to dodge
          expect(error.message).not.toContain('255');
          expect(
            (error as unknown as { metadata: Record<string, unknown> }).metadata
              .code,
          ).toBeUndefined();
        } finally {
          console.error = originalStderr;
        }
      });
    });
  });
});
