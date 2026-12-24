import { ConstraintError } from 'helpful-errors';
import { getError } from 'test-fns';

import { getCloneSayDebugLogDayCutoff } from './getCloneSayDebugLogDayCutoff';
import { CLONE_SAY_DEBUG_LOG_TTL_DAYS } from './getCloneSayDebugLogPath';

const TEST_CASES = [
  { at: new Date(2026, 11, 11, 9, 14), ttlDays: 3, expected: '2026-12-09' },
  { at: new Date(2027, 0, 1, 0, 5), ttlDays: 3, expected: '2026-12-30' },
  { at: new Date(2028, 2, 1, 23, 59), ttlDays: 3, expected: '2028-02-28' },
  { at: new Date(2026, 11, 11), ttlDays: 1, expected: '2026-12-11' },
];

describe('getCloneSayDebugLogDayCutoff', () => {
  TEST_CASES.map((thisCase) =>
    test(`ttl ${thisCase.ttlDays} at ${thisCase.at.toDateString()} → ${thisCase.expected}`, () => {
      expect(
        getCloneSayDebugLogDayCutoff({
          at: thisCase.at,
          ttlDays: thisCase.ttlDays,
        }),
      ).toEqual(thisCase.expected);
    }),
  );

  // the invariant "today is never expired" holds only for a ttl of 1 or more
  [0, -1, 2.5, Number.NaN].map((ttlDays) =>
    test(`ttl ${ttlDays} is refused, since it could expire today`, async () => {
      const error = await getError(async () =>
        getCloneSayDebugLogDayCutoff({ at: new Date(2026, 11, 11), ttlDays }),
      );
      expect(error).toBeInstanceOf(ConstraintError);
    }),
  );

  // an invalid date reads `NaN-NaN-NaN`, which every real day sorts before: the prune would delete all
  test('an invalid date is refused, since its cutoff would expire every day', async () => {
    const error = await getError(async () =>
      getCloneSayDebugLogDayCutoff({
        at: new Date('not-a-date'),
        ttlDays: 3,
      }),
    );
    expect(error).toBeInstanceOf(ConstraintError);
  });

  // a ttl past the date range overflows the cutoff to `NaN-NaN-NaN`, which sorts after every real day
  test('a ttl that overflows the date range is refused, since its cutoff would expire every day', async () => {
    const error = await getError(async () =>
      getCloneSayDebugLogDayCutoff({
        at: new Date(2026, 11, 11),
        ttlDays: 1e9,
      }),
    );
    expect(error).toBeInstanceOf(ConstraintError);
  });

  // the shipped ttl must itself be valid, or every writer would throw
  test('the shipped ttl constant is accepted', () => {
    expect(() =>
      getCloneSayDebugLogDayCutoff({
        at: new Date(2026, 11, 11),
        ttlDays: CLONE_SAY_DEBUG_LOG_TTL_DAYS,
      }),
    ).not.toThrow();
  });
});
