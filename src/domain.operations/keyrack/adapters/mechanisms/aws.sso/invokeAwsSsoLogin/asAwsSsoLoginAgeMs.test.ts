import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { asAwsSsoLoginAgeMs } from './asAwsSsoLoginAgeMs';

const TEST_CASES = [
  {
    description: 'a login that began this instant',
    given: {
      startedAt: asIsoTimeStamp('2026-12-04T10:00:00.000Z'),
      until: asIsoTimeStamp('2026-12-04T10:00:00.000Z'),
    },
    expected: 0,
  },
  {
    description: 'a login that began ninety seconds ago',
    given: {
      startedAt: asIsoTimeStamp('2026-12-04T10:00:00.000Z'),
      until: asIsoTimeStamp('2026-12-04T10:01:30.000Z'),
    },
    expected: 90_000,
  },
] as const;

describe('asAwsSsoLoginAgeMs', () => {
  TEST_CASES.map((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the age is cast', () => {
        then(`it is ${thisCase.expected}ms`, () => {
          expect(asAwsSsoLoginAgeMs(thisCase.given)).toEqual(thisCase.expected);
        });
      });
    }),
  );
});
