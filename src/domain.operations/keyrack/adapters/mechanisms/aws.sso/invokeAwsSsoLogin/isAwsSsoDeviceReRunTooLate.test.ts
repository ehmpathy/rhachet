import { asIsoTimeStamp } from 'iso-time';

import { isAwsSsoDeviceReRunTooLate } from './isAwsSsoDeviceReRunTooLate';

const EXPIRES_AT = asIsoTimeStamp('2027-01-01T12:10:00.000Z');
const BEFORE = asIsoTimeStamp('2027-01-01T12:05:00.000Z');
const PAST = asIsoTimeStamp('2027-01-01T12:09:00.000Z');

const TEST_CASES = [
  {
    description: 'a re-run before the last good minute is in time',
    given: { isLiveReader: false, until: BEFORE },
    expect: { output: false },
  },
  {
    description: 'a re-run past the last good minute is too late',
    given: { isLiveReader: false, until: PAST },
    expect: { output: true },
  },
  {
    description: 'a live reader past the last good minute is never too late',
    given: { isLiveReader: true, until: PAST },
    expect: { output: false },
  },
];

describe('isAwsSsoDeviceReRunTooLate', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(
        isAwsSsoDeviceReRunTooLate({
          isLiveReader: thisCase.given.isLiveReader,
          expiresAt: EXPIRES_AT,
          until: thisCase.given.until,
        }),
      ).toEqual(thisCase.expect.output);
    }),
  );
});
