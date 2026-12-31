import { given, then, when } from 'test-fns';

import { isAwsSsoLoginClaimStale } from './isAwsSsoLoginClaimStale';

const TEST_CASES = [
  {
    description: 'a claim inside the window',
    given: { ageMs: 9_999, staleMs: 10_000 },
    expected: false,
  },
  {
    description: 'a claim past the window',
    given: { ageMs: 10_001, staleMs: 10_000 },
    expected: true,
  },
  {
    description: 'a claim whose age cannot be read (it vanished)',
    given: { ageMs: null, staleMs: 10_000 },
    expected: false,
  },
] as const;

describe('isAwsSsoLoginClaimStale', () => {
  TEST_CASES.map((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the claim is judged', () => {
        then(`it is ${thisCase.expected}`, () => {
          expect(isAwsSsoLoginClaimStale(thisCase.given)).toEqual(
            thisCase.expected,
          );
        });
      });
    }),
  );
});
