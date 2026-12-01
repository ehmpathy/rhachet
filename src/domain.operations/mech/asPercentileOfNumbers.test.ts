import { then } from 'test-fns';

import { asPercentileOfNumbers } from './asPercentileOfNumbers';

const TEST_CASES = [
  {
    description: 'an empty list reads null',
    values: [],
    percentile: 50,
    expect: null,
  },
  {
    description: 'one value is every percentile',
    values: [7],
    percentile: 95,
    expect: 7,
  },
  {
    description: 'p50 of an odd list is its middle',
    values: [5, 1, 3],
    percentile: 50,
    expect: 3,
  },
  {
    description: 'p50 of an even list is the lower middle',
    values: [4, 1, 3, 2],
    percentile: 50,
    expect: 2,
  },
  {
    description: 'p95 of twenty values is the nineteenth',
    values: Array.from({ length: 20 }, (_, index) => index + 1),
    percentile: 95,
    expect: 19,
  },
  {
    description: 'p0 is the least value',
    values: [9, 4, 6],
    percentile: 0,
    expect: 4,
  },
];

describe('asPercentileOfNumbers', () => {
  TEST_CASES.forEach((thisCase) =>
    then(thisCase.description, () => {
      expect(
        asPercentileOfNumbers({
          values: thisCase.values,
          percentile: thisCase.percentile,
        }),
      ).toEqual(thisCase.expect);
    }),
  );
});
