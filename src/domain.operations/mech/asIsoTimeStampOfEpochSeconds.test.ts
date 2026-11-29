import { asIsoTimeStampOfEpochSeconds } from './asIsoTimeStampOfEpochSeconds';

const TEST_CASES = [
  {
    description: 'a real count of seconds is its instant',
    given: { seconds: 1795910400 },
    expect: '2026-11-29T00:00:00Z',
  },
  {
    description: 'zero is the epoch',
    given: { seconds: 0 },
    expect: '1970-01-01T00:00:00Z',
  },
  {
    description: 'null is absent',
    given: { seconds: null },
    expect: null,
  },
  {
    description: 'a non-finite count is absent',
    given: { seconds: Number.POSITIVE_INFINITY },
    expect: null,
  },
  {
    description:
      'a finite count past the range of a Date is absent, never a RangeError',
    given: { seconds: 1e300 },
    expect: null,
  },
];

describe('asIsoTimeStampOfEpochSeconds', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asIsoTimeStampOfEpochSeconds(thisCase.given)).toEqual(
        thisCase.expect,
      );
    }),
  );
});
