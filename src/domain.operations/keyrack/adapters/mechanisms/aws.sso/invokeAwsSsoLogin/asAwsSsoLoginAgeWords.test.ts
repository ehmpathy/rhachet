import { given, then, when } from 'test-fns';

import { asAwsSsoLoginAgeWords } from './asAwsSsoLoginAgeWords';

const TEST_CASES = [
  { description: 'a fresh login', ageMs: 0, expected: 'just now' },
  { description: 'just under a minute', ageMs: 59_999, expected: 'just now' },
  { description: 'one minute', ageMs: 60_000, expected: '1m ago' },
  {
    description: 'several minutes',
    ageMs: 3 * 60_000,
    expected: '3m ago',
  },
  {
    description: 'minutes and seconds',
    ageMs: 125_000,
    expected: '2m 5s ago',
  },
] as const;

describe('asAwsSsoLoginAgeWords', () => {
  TEST_CASES.map((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the age is cast', () => {
        then(`it reads "${thisCase.expected}"`, () => {
          expect(asAwsSsoLoginAgeWords({ ageMs: thisCase.ageMs })).toEqual(
            thisCase.expected,
          );
        });
      });
    }),
  );
});
