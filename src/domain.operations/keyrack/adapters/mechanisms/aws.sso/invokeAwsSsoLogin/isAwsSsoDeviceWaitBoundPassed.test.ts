import { asIsoTimeStamp } from 'iso-time';

import { isAwsSsoDeviceWaitBoundPassed } from './isAwsSsoDeviceWaitBoundPassed';

const SINCE = asIsoTimeStamp('2027-01-01T10:00:00.000Z');

const TEST_CASES = [
  {
    description: 'a wait inside its bound goes on',
    given: { until: asIsoTimeStamp('2027-01-01T10:04:59.999Z') },
    expect: { output: false },
  },
  {
    description: 'a wait at its bound ends',
    given: { until: asIsoTimeStamp('2027-01-01T10:05:00.000Z') },
    expect: { output: true },
  },
  {
    description: 'a wait past its bound ends',
    given: { until: asIsoTimeStamp('2027-01-01T10:06:00.000Z') },
    expect: { output: true },
  },
];

describe('isAwsSsoDeviceWaitBoundPassed', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(
        isAwsSsoDeviceWaitBoundPassed({
          since: SINCE,
          until: thisCase.given.until,
          timeout: { minutes: 5 },
        }),
      ).toEqual(thisCase.expect.output);
    }),
  );
});
