import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { isAwsSsoDeviceAnswerBeforeRun } from './isAwsSsoDeviceAnswerBeforeRun';

const SINCE = asIsoTimeStamp('2027-01-01T12:00:00.000Z');

const TEST_CASES = [
  {
    description: 'no ask yet: no answer to be stale',
    given: { askedAt: null, since: SINCE },
    expected: false,
  },
  {
    description: 'an answer from a prior run',
    given: {
      askedAt: asIsoTimeStamp('2027-01-01T11:59:58.000Z'),
      since: SINCE,
    },
    expected: true,
  },
  {
    description: 'an answer at the moment this run began',
    given: { askedAt: SINCE, since: SINCE },
    expected: false,
  },
  {
    description: 'an answer this run got, or a peer got since it began',
    given: {
      askedAt: asIsoTimeStamp('2027-01-01T12:00:03.000Z'),
      since: SINCE,
    },
    expected: false,
  },
] as const;

describe('isAwsSsoDeviceAnswerBeforeRun', () => {
  TEST_CASES.forEach((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the answer is judged', () => {
        then(`it is ${thisCase.expected}`, () => {
          expect(isAwsSsoDeviceAnswerBeforeRun(thisCase.given)).toEqual(
            thisCase.expected,
          );
        });
      });
    }),
  );
});
