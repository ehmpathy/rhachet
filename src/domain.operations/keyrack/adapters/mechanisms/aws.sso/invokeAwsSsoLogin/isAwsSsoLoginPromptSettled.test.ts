import { given, then, when } from 'test-fns';

import type { AwsSsoLoginPrompt } from './asAwsSsoLoginPrompt';
import { isAwsSsoLoginPromptSettled } from './isAwsSsoLoginPromptSettled';

const DEVICE_PLAIN: AwsSsoLoginPrompt = {
  flow: 'device-code',
  url: 'https://d-1.awsapps.com/start/#/device',
  code: 'BPPH-FGHL',
  viaAutofill: false,
};
const DEVICE_AUTOFILL: AwsSsoLoginPrompt = {
  ...DEVICE_PLAIN,
  viaAutofill: true,
};
const BROWSER: AwsSsoLoginPrompt = {
  flow: 'browser',
  url: 'https://oidc.us-east-1.amazonaws.com/authorize',
  code: null,
  viaAutofill: false,
};
const BASE = {
  isEnded: false,
  promptSeenAtMs: 1_000,
  nowMs: 1_000,
  settleMs: 500,
};

const TEST_CASES = [
  {
    description: 'no prompt yet',
    given: { ...BASE, prompt: null },
    expected: false,
  },
  {
    description: 'a browser flow',
    given: { ...BASE, prompt: BROWSER },
    expected: true,
  },
  {
    description: 'the autofill url is in',
    given: { ...BASE, prompt: DEVICE_AUTOFILL },
    expected: true,
  },
  {
    description: 'a plain prompt, inside the settle window',
    given: { ...BASE, prompt: DEVICE_PLAIN, nowMs: 1_499 },
    expected: false,
  },
  {
    description: 'a plain prompt, past the settle window',
    given: { ...BASE, prompt: DEVICE_PLAIN, nowMs: 1_500 },
    expected: true,
  },
  {
    description: 'a plain prompt, and the cli ended',
    given: { ...BASE, prompt: DEVICE_PLAIN, isEnded: true },
    expected: true,
  },
  {
    description: 'a plain prompt first seen this tick',
    given: { ...BASE, prompt: DEVICE_PLAIN, promptSeenAtMs: null },
    expected: false,
  },
] as const;

describe('isAwsSsoLoginPromptSettled', () => {
  TEST_CASES.map((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the settle is judged', () => {
        then(`it is ${thisCase.expected}`, () => {
          expect(isAwsSsoLoginPromptSettled(thisCase.given)).toEqual(
            thisCase.expected,
          );
        });
      });
    }),
  );
});
