import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { isAwsSsoDeviceAskDue } from './isAwsSsoDeviceAskDue';

const ASKED_AT = asIsoTimeStamp('2027-01-01T10:03:00.000Z');

const TEST_CASES = [
  {
    description: 'a code never asked about yet',
    given: {
      askedAt: null,
      interval: { seconds: 5 },
      until: asIsoTimeStamp('2027-01-01T10:00:01.000Z'),
    },
    expected: true,
  },
  {
    description: 'a re-run one second after the last ask, inside a 5s interval',
    given: {
      askedAt: ASKED_AT,
      interval: { seconds: 5 },
      until: asIsoTimeStamp('2027-01-01T10:03:01.000Z'),
    },
    expected: false,
  },
  {
    description: 'a re-run at the interval exactly',
    given: {
      askedAt: ASKED_AT,
      interval: { seconds: 5 },
      until: asIsoTimeStamp('2027-01-01T10:03:05.000Z'),
    },
    expected: true,
  },
  {
    description: 'a slowed interval of 10s keeps a 7s re-run quiet',
    given: {
      askedAt: ASKED_AT,
      interval: { seconds: 10 },
      until: asIsoTimeStamp('2027-01-01T10:03:07.000Z'),
    },
    expected: false,
  },
] as const;

describe('isAwsSsoDeviceAskDue', () => {
  TEST_CASES.forEach((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the ask is judged', () => {
        then(`it is ${thisCase.expected}`, () => {
          expect(isAwsSsoDeviceAskDue(thisCase.given)).toEqual(
            thisCase.expected,
          );
        });
      });
    }),
  );
});
