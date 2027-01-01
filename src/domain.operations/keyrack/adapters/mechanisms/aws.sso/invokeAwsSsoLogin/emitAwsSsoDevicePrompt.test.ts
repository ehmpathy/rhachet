import { asIsoTimeStamp } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

import { genSampleAwsSsoDeviceLogin } from '@src/.test/assets/genSampleAwsSsoDeviceLogin';
import type { AwsSsoDeviceLogin } from '@src/access/daos/daoAwsSsoDeviceLogin';

import { emitAwsSsoDevicePrompt } from './emitAwsSsoDevicePrompt';

/** a record whose code began `startedAgo` ms ago and dies `expiresAhead` ms from now */
const genRecord = (input: {
  startedAgo: number;
  expiresAhead: number;
}): AwsSsoDeviceLogin =>
  genSampleAwsSsoDeviceLogin({
    startedAt: asIsoTimeStamp(new Date(Date.now() - input.startedAgo)),
    expiresAt: asIsoTimeStamp(new Date(Date.now() + input.expiresAhead)),
    verificationUriComplete:
      'https://device.sso.us-east-1.amazonaws.com/?user_code=WXYZ-ABCD',
    userCode: 'WXYZ-ABCD',
  });

/** the lines the prompt prints for one record */
const getLinesOfPrompt = (input: { record: AwsSsoDeviceLogin }): string => {
  const lines: string[] = [];
  const spy = jest.spyOn(console, 'log').mockImplementation((line: unknown) => {
    lines.push(String(line));
  });
  try {
    emitAwsSsoDevicePrompt({ record: input.record, indent: '   │  ' });
  } finally {
    spy.mockRestore();
  }
  return lines.join('\n');
};

describe('emitAwsSsoDevicePrompt', () => {
  given('[case1] a code shown the moment it began', () => {
    when('[t0] the prompt renders', () => {
      const text = useBeforeAll(async () => ({
        value: getLinesOfPrompt({
          record: genRecord({ startedAgo: 0, expiresAhead: 10 * 60_000 }),
        }),
      }));

      then('it names the full life of the code, and an age of just now', () => {
        expect(text.value).toContain('within 10m');
        expect(text.value).toContain('just now');
      });
    });
  });

  given(
    '[case2] the same code, shown again on a re-run 3 minutes later',
    () => {
      when('[t0] the prompt renders', () => {
        const text = useBeforeAll(async () => ({
          value: getLinesOfPrompt({
            record: genRecord({
              startedAgo: 3 * 60_000,
              expiresAhead: 7 * 60_000,
            }),
          }),
        }));

        then('the time left counts down to the code death', () => {
          expect(text.value).toContain('within 7m');
          expect(text.value).not.toContain('within 10m');
        });

        then('the age counts up from the start of the code', () => {
          expect(text.value).toContain('3m ago');
          expect(text.value).not.toContain('just now');
        });

        then('it shows the same link and code', () => {
          expect(text.value).toContain('🔑 WXYZ-ABCD');
          expect(text.value).toContain('?user_code=WXYZ-ABCD');
        });

        then('it never shows the device code or the client secret', () => {
          expect(text.value).not.toContain('device-code-sentinel');
          expect(text.value).not.toContain('client-secret-sentinel');
        });
      });
    },
  );

  given('[case3] a code past its death, shown by a late render', () => {
    when('[t0] the prompt renders', () => {
      const text = useBeforeAll(async () => ({
        value: getLinesOfPrompt({
          record: genRecord({ startedAgo: 11 * 60_000, expiresAhead: -60_000 }),
        }),
      }));

      then('the time left floors at zero, never a negative span', () => {
        expect(text.value).not.toMatch(/within -/);
        expect(text.value).toContain('within 0s');
      });
    });
  });
});
