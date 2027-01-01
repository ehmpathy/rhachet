import { asIsoTimeStamp } from 'iso-time';

import { isAwsSsoDeviceCodeExpired } from './isAwsSsoDeviceCodeExpired';

const EXPIRES_AT = asIsoTimeStamp('2027-01-01T10:10:00.000Z');

const TEST_CASES = [
  {
    description: 'a code before its expiry lives',
    given: { until: asIsoTimeStamp('2027-01-01T10:09:59.999Z') },
    expect: { output: false },
  },
  {
    description: 'a code at its expiry is dead',
    given: { until: EXPIRES_AT },
    expect: { output: true },
  },
  {
    description: 'a code past its expiry is dead',
    given: { until: asIsoTimeStamp('2027-01-01T10:11:00.000Z') },
    expect: { output: true },
  },
];

describe('isAwsSsoDeviceCodeExpired', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(
        isAwsSsoDeviceCodeExpired({
          expiresAt: EXPIRES_AT,
          until: thisCase.given.until,
        }),
      ).toEqual(thisCase.expect.output);
    }),
  );
});
