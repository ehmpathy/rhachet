import { given, then, when } from 'test-fns';

import { isAwsSsoLoginBoundPassed } from './isAwsSsoLoginBoundPassed';

const BASE = {
  isLiveReader: true,
  watchedSinceMs: 0,
  nowMs: 0,
  timeoutMs: 600_000,
};

const TEST_CASES = [
  {
    description: 'a live reader, inside the bound',
    given: { ...BASE, nowMs: 599_999 },
    expected: false,
  },
  {
    description: 'a live reader, at the bound',
    given: { ...BASE, nowMs: 600_000 },
    expected: true,
  },
  {
    description: 'no live reader, long past any bound',
    given: { ...BASE, isLiveReader: false, nowMs: 9_000_000 },
    expected: false,
  },
] as const;

describe('isAwsSsoLoginBoundPassed', () => {
  TEST_CASES.map((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the bound is judged', () => {
        then(`it is ${thisCase.expected}`, () => {
          expect(isAwsSsoLoginBoundPassed(thisCase.given)).toEqual(
            thisCase.expected,
          );
        });
      });
    }),
  );
});
