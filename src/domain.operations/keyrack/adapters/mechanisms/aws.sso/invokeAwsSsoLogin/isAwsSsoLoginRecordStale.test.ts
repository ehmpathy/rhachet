import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { isAwsSsoLoginRecordStale } from './isAwsSsoLoginRecordStale';

const BASE = {
  startedAt: asIsoTimeStamp('2026-12-04T10:00:00.000Z'),
  until: asIsoTimeStamp('2026-12-04T10:00:00.000Z'),
  staleMs: 15 * 60_000,
} as const;

const TEST_CASES = [
  {
    description: 'a record just written',
    given: BASE,
    expected: false,
  },
  {
    description: 'a record at the stale age exactly',
    given: { ...BASE, until: asIsoTimeStamp('2026-12-04T10:15:00.000Z') },
    expected: false,
  },
  {
    description: 'a record one second past the stale age',
    given: { ...BASE, until: asIsoTimeStamp('2026-12-04T10:15:01.000Z') },
    expected: true,
  },
] as const;

describe('isAwsSsoLoginRecordStale', () => {
  TEST_CASES.map((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the record is judged', () => {
        then(`it is ${thisCase.expected}`, () => {
          expect(isAwsSsoLoginRecordStale(thisCase.given)).toEqual(
            thisCase.expected,
          );
        });
      });
    }),
  );
});
