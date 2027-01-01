import { asIsoTimeStamp, toMilliseconds } from 'iso-time';

import { asAwsSsoDeviceLeft } from './asAwsSsoDeviceLeft';

const EXPIRES_AT = asIsoTimeStamp('2027-01-01T10:10:00.000Z');

const TEST_CASES = [
  {
    description: 'a code with ninety seconds left says so',
    given: { until: asIsoTimeStamp('2027-01-01T10:08:30.000Z') },
    expect: { output: { seconds: 90 } },
  },
  {
    description: 'a code at its expiry has none left',
    given: { until: EXPIRES_AT },
    expect: { output: { seconds: 0 } },
  },
  {
    description: 'a code past its expiry has none left, never below zero',
    given: { until: asIsoTimeStamp('2027-01-01T10:12:00.000Z') },
    expect: { output: { seconds: 0 } },
  },
];

describe('asAwsSsoDeviceLeft', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const left = asAwsSsoDeviceLeft({
        expiresAt: EXPIRES_AT,
        until: thisCase.given.until,
      });
      expect(toMilliseconds(left)).toEqual(
        toMilliseconds(thisCase.expect.output),
      );
    }),
  );
});
