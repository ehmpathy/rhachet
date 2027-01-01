import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { isAwsSsoDeviceLastGoodPassed } from './isAwsSsoDeviceLastGoodPassed';

const EXPIRES_AT = asIsoTimeStamp('2027-01-01T10:10:00.000Z');

const TEST_CASES = [
  {
    description: 'a re-run three minutes after the ask',
    given: {
      expiresAt: EXPIRES_AT,
      until: asIsoTimeStamp('2027-01-01T10:03:00.000Z'),
    },
    expected: false,
  },
  {
    description: 'a re-run one second before the last good minute',
    given: {
      expiresAt: EXPIRES_AT,
      until: asIsoTimeStamp('2027-01-01T10:07:59.000Z'),
    },
    expected: false,
  },
  {
    description: 'a re-run at the last good minute exactly',
    given: {
      expiresAt: EXPIRES_AT,
      until: asIsoTimeStamp('2027-01-01T10:08:00.000Z'),
    },
    expected: true,
  },
  {
    description: 'a re-run after the code died',
    given: {
      expiresAt: EXPIRES_AT,
      until: asIsoTimeStamp('2027-01-01T10:40:00.000Z'),
    },
    expected: true,
  },
] as const;

describe('isAwsSsoDeviceLastGoodPassed', () => {
  TEST_CASES.forEach((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the re-run is judged', () => {
        then(`it is ${thisCase.expected}`, () => {
          expect(isAwsSsoDeviceLastGoodPassed(thisCase.given)).toEqual(
            thisCase.expected,
          );
        });
      });
    }),
  );
});
