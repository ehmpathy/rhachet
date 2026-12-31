import { getError } from 'test-fns';

import { asIsoQuantOfCount } from './asIsoQuantOfCount';
import { asQuantCount } from './asQuantCount';
import type { IsoQuantFamily } from './IsoQuant';

const TEST_CASES: Array<{
  description: string;
  given: { count: number; family: IsoQuantFamily };
  expect: string;
}> = [
  {
    description: 'exact in MiB, not in GiB',
    given: { count: 1688207360, family: 'B' },
    expect: 'MiB 1610',
  },
  {
    description: 'exact in the largest that fits',
    given: { count: 5368709120, family: 'B' },
    expect: 'GiB 5',
  },
  {
    description: 'exact in none: three digits, to the nearest',
    given: { count: 1688207361, family: 'B' },
    expect: 'MiB 1610',
  },
  {
    description:
      'a few bytes past a round one: no digit is lost to a larger unit',
    given: { count: 5242881, family: 'B' },
    expect: 'KiB 5120',
  },
  {
    description: 'small, and exact in bytes alone',
    given: { count: 1025, family: 'B' },
    expect: 'B 1025',
  },
  {
    description: 'none',
    given: { count: 0, family: 'B' },
    expect: 'B 0',
  },
  {
    description: 'a size per time',
    given: { count: 52428800, family: 'B/s' },
    expect: 'MiB/s 50',
  },
  {
    description: 'cores, to the hundredth',
    given: { count: 1.23456, family: 'CORE' },
    expect: 'CORE 1.23',
  },
  {
    description: 'a part of a core',
    given: { count: 0.05, family: 'CORE' },
    expect: 'CORE 0.05',
  },
  {
    description: 'tasks',
    given: { count: 1024, family: 'TASK' },
    expect: 'TASK 1024',
  },
];

describe('asIsoQuantOfCount', () => {
  TEST_CASES.forEach((thisCase) =>
    test(`${thisCase.description}: ${thisCase.expect}`, () => {
      expect(asIsoQuantOfCount(thisCase.given)).toEqual(thisCase.expect);
    }),
  );

  test('what is exact comes back as the same count', () => {
    for (const count of [1, 1024, 1688207360, 5368709120, 1099511627776])
      expect(
        asQuantCount({ quant: asIsoQuantOfCount({ count, family: 'B' }) }),
      ).toEqual(count);
  });

  test('below zero, or no number: a code defect', async () => {
    for (const count of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const error = await getError(() =>
        asIsoQuantOfCount({ count, family: 'B' }),
      );
      expect(error.message).toContain('no amount has such a count');
    }
  });
});
