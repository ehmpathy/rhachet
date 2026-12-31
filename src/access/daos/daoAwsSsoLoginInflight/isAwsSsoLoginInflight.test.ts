import { given, then, when } from 'test-fns';

import { isAwsSsoLoginInflight } from './isAwsSsoLoginInflight';

const TEST_CASES = [
  {
    description: 'the shape the dao writes',
    value: { pid: 4242, startedAt: '2026-12-01T16:00:00.000Z' },
    expected: true,
  },
  {
    description: 'a pid as a string',
    value: { pid: '4242', startedAt: '2026-12-01T16:00:00.000Z' },
    expected: false,
  },
  {
    description: 'a zero pid, which would signal the process group',
    value: { pid: 0, startedAt: '2026-12-01T16:00:00.000Z' },
    expected: false,
  },
  {
    description: 'a negative pid',
    value: { pid: -1, startedAt: '2026-12-01T16:00:00.000Z' },
    expected: false,
  },
  {
    description: 'a startedAt that is no timestamp',
    value: { pid: 4242, startedAt: 'soon' },
    expected: false,
  },
  { description: 'no startedAt', value: { pid: 4242 }, expected: false },
  { description: 'an array', value: [4242], expected: false },
  { description: 'null', value: null, expected: false },
] as const;

describe('isAwsSsoLoginInflight', () => {
  TEST_CASES.map((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the shape is checked', () => {
        then(`it is ${thisCase.expected}`, () => {
          expect(isAwsSsoLoginInflight(thisCase.value)).toEqual(
            thisCase.expected,
          );
        });
      });
    }),
  );
});
