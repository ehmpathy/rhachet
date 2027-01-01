import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { asAwsSsoDeviceLastGoodAt } from './asAwsSsoDeviceLastGoodAt';

const TEST_CASES = [
  {
    description: 'a code that dies on a whole minute',
    given: { expiresAt: asIsoTimeStamp('2027-01-01T10:10:00.000Z') },
    expected: '2027-01-01T10:08:00.000Z',
  },
  {
    description: 'a code that dies mid-minute, floored to the minute before',
    given: { expiresAt: asIsoTimeStamp('2027-01-01T10:10:41.000Z') },
    expected: '2027-01-01T10:08:00.000Z',
  },
  {
    description: 'a code whose margin crosses an hour',
    given: { expiresAt: asIsoTimeStamp('2027-01-01T11:01:30.000Z') },
    expected: '2027-01-01T10:59:00.000Z',
  },
] as const;

describe('asAwsSsoDeviceLastGoodAt', () => {
  TEST_CASES.forEach((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the last good minute is cast', () => {
        then(`it is ${thisCase.expected}`, () => {
          expect(asAwsSsoDeviceLastGoodAt(thisCase.given)).toEqual(
            asIsoTimeStamp(thisCase.expected),
          );
        });
      });
    }),
  );
});
