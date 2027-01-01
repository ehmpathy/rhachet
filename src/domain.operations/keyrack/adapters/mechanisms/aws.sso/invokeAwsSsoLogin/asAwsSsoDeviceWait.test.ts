import { asIsoTimeStamp, toMilliseconds } from 'iso-time';

import { asAwsSsoDeviceWait } from './asAwsSsoDeviceWait';

const STARTED_AT = asIsoTimeStamp('2027-01-01T10:00:00.000Z');

const TEST_CASES = [
  {
    description: 'the first ask is due one interval after the code began',
    given: {
      askedAt: null,
      until: asIsoTimeStamp('2027-01-01T10:00:02.000Z'),
      interval: { seconds: 5 },
    },
    expect: { output: { seconds: 3 } },
  },
  {
    description: 'a later ask is due one interval after the last ask',
    given: {
      askedAt: asIsoTimeStamp('2027-01-01T10:01:00.000Z'),
      until: asIsoTimeStamp('2027-01-01T10:01:01.000Z'),
      interval: { seconds: 5 },
    },
    expect: { output: { seconds: 4 } },
  },
  {
    description: 'a due ask waits the floor, never zero',
    given: {
      askedAt: null,
      until: asIsoTimeStamp('2027-01-01T10:00:09.000Z'),
      interval: { seconds: 5 },
    },
    expect: { output: { milliseconds: 250 } },
  },
  {
    description:
      'an interval slow_down stretched to 45s: the wait is the rest of it, never past it',
    given: {
      askedAt: asIsoTimeStamp('2027-01-01T10:01:00.000Z'),
      until: asIsoTimeStamp('2027-01-01T10:01:01.000Z'),
      interval: { seconds: 45 },
    },
    expect: { output: { seconds: 44 } },
  },
];

describe('asAwsSsoDeviceWait', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const wait = asAwsSsoDeviceWait({
        record: {
          startedAt: STARTED_AT,
          askedAt: thisCase.given.askedAt,
          interval: thisCase.given.interval,
        },
        until: thisCase.given.until,
        floor: { milliseconds: 250 },
      });
      expect(toMilliseconds(wait)).toEqual(
        toMilliseconds(thisCase.expect.output),
      );
    }),
  );
});
