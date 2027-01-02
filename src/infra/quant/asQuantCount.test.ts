import { asQuantCount } from './asQuantCount';
import type { IsoQuant } from './IsoQuant';

const TEST_CASES: Array<{ given: IsoQuant; expect: number }> = [
  { given: 'B 7', expect: 7 },
  { given: 'B 0', expect: 0 },
  { given: 'KiB 1', expect: 1024 },
  { given: 'MiB 256', expect: 268435456 },
  { given: 'GiB 1.5', expect: 1610612736 },
  { given: 'TiB 1', expect: 1099511627776 },
  { given: 'MiB/s 50', expect: 52428800 },
  { given: 'CORE 0.5', expect: 0.5 },
  { given: 'TASK 64', expect: 64 },
  { given: 'EVENT/min 120', expect: 120 },
];

describe('asQuantCount', () => {
  TEST_CASES.forEach((thisCase) =>
    test(`${thisCase.given} → ${thisCase.expect}`, () => {
      expect(asQuantCount({ quant: thisCase.given })).toEqual(thisCase.expect);
    }),
  );

  test('a part of a byte is dropped, so a limit is never above what was written', () => {
    expect(asQuantCount({ quant: 'KiB 1.0009' })).toEqual(1024);
  });
});
