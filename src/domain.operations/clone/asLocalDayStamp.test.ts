import { asLocalDayStamp } from './asLocalDayStamp';

const TEST_CASES = [
  { at: new Date(2026, 11, 11, 9, 14), expected: '2026-12-11' },
  { at: new Date(2026, 0, 1, 0, 0), expected: '2026-01-01' },
  { at: new Date(2026, 11, 31, 23, 59), expected: '2026-12-31' },
  { at: new Date(2028, 1, 29, 12, 0), expected: '2028-02-29' },
  { at: new Date(2026, 8, 5), expected: '2026-09-05' },
];

describe('asLocalDayStamp', () => {
  TEST_CASES.map((thisCase) =>
    test(`${thisCase.at.toDateString()} → ${thisCase.expected}`, () => {
      expect(asLocalDayStamp({ at: thisCase.at })).toEqual(thisCase.expected);
    }),
  );
});
