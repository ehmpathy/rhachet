import { asIsoTimeStamp } from 'iso-time';

import { asAwsSsoDeviceTimedOut } from './asAwsSsoDeviceTimedOut';

const RECORD = {
  expiresAt: asIsoTimeStamp('2027-01-01T12:10:00.000Z'),
  userCode: 'ABCD-EFGH',
};
const LAST_GOOD_AT = asIsoTimeStamp('2027-01-01T12:08:00.000Z');

const TEST_CASES = [
  {
    description:
      'before the last good minute, the code and its minute are named',
    given: { until: asIsoTimeStamp('2027-01-01T12:05:00.000Z') },
    expect: {
      output: {
        status: 'timedout',
        lastGoodAt: LAST_GOOD_AT,
        userCode: 'ABCD-EFGH',
      },
    },
  },
  {
    description: 'past the last good minute, neither is named',
    given: { until: asIsoTimeStamp('2027-01-01T12:09:00.000Z') },
    expect: {
      output: { status: 'timedout', lastGoodAt: null, userCode: null },
    },
  },
];

describe('asAwsSsoDeviceTimedOut', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(
        asAwsSsoDeviceTimedOut({
          record: RECORD,
          lastGoodAt: LAST_GOOD_AT,
          until: thisCase.given.until,
        }),
      ).toEqual(thisCase.expect.output);
    }),
  );
});
