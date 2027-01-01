import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { asAwsSsoDeviceLastGoodWords } from './asAwsSsoDeviceLastGoodWords';

const TEST_CASES = [
  {
    description: 'a box in utc',
    given: {
      at: asIsoTimeStamp('2027-01-01T10:08:00.000Z'),
      timeZone: 'UTC',
    },
    expected: '10:08 UTC',
  },
  {
    description: 'a box east of utc, with its zone named',
    given: {
      at: asIsoTimeStamp('2027-01-01T10:08:00.000Z'),
      timeZone: 'Asia/Tokyo',
    },
    expected: '19:08 GMT+9',
  },
  {
    description: 'a minute after midnight reads as 00, never 24',
    given: {
      at: asIsoTimeStamp('2027-01-01T00:01:00.000Z'),
      timeZone: 'UTC',
    },
    expected: '00:01 UTC',
  },
] as const;

describe('asAwsSsoDeviceLastGoodWords', () => {
  TEST_CASES.forEach((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the words are cast', () => {
        then(`they read ${thisCase.expected}`, () => {
          expect(asAwsSsoDeviceLastGoodWords(thisCase.given)).toEqual(
            thisCase.expected,
          );
        });
      });
    }),
  );
});
