import { getError } from 'test-fns';

import { asIsoDurationOfMs } from './asIsoDurationOfMs';

const TEST_CASES = [
  { ms: 0, out: 'PT0S' },
  { ms: 1, out: 'PT0.001S' },
  { ms: 1180, out: 'PT1.18S' },
  { ms: 1000, out: 'PT1S' },
  { ms: 90_000, out: 'PT90S' },
  { ms: 120_000, out: 'PT2M' },
  { ms: 5_400_000, out: 'PT90M' },
  { ms: 3_600_000, out: 'PT1H' },
  { ms: 604_800_000, out: 'PT168H' },
  { ms: 0.6, out: 'PT0.001S' },
];

describe('asIsoDurationOfMs', () => {
  for (const { ms, out } of TEST_CASES)
    it(`${ms} is ${out}`, () => {
      expect(asIsoDurationOfMs({ ms })).toEqual(out);
    });
  it('refuses what is no length', async () => {
    for (const ms of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const error = await getError(async () => asIsoDurationOfMs({ ms }));
      expect(error.message).toContain('no duration has such a length');
    }
  });
});
