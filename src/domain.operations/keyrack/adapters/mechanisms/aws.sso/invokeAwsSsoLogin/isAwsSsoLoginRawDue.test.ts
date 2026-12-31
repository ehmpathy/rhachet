import { given, then, when } from 'test-fns';

import { isAwsSsoLoginRawDue } from './isAwsSsoLoginRawDue';

const BASE = {
  prompt: null,
  firstOutputAtMs: 1_000,
  nowMs: 1_000,
  graceMs: 4_000,
};

const TEST_CASES = [
  {
    description: 'a known prompt',
    given: {
      ...BASE,
      nowMs: 9_000,
      prompt: {
        flow: 'browser',
        url: 'https://x',
        code: null,
        viaAutofill: false,
      } as const,
    },
    expected: false,
  },
  {
    description: 'the cli has not spoken',
    given: { ...BASE, firstOutputAtMs: null, nowMs: 9_000 },
    expected: false,
  },
  {
    description: 'unknown words, inside the grace',
    given: { ...BASE, nowMs: 4_999 },
    expected: false,
  },
  {
    description: 'unknown words, past the grace',
    given: { ...BASE, nowMs: 5_000 },
    expected: true,
  },
] as const;

describe('isAwsSsoLoginRawDue', () => {
  TEST_CASES.map((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the raw passthrough is judged', () => {
        then(`it is ${thisCase.expected}`, () => {
          expect(isAwsSsoLoginRawDue(thisCase.given)).toEqual(
            thisCase.expected,
          );
        });
      });
    }),
  );
});
