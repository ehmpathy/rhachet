import { given, then, when } from 'test-fns';

import { genSampleBrainAuthUsage } from '@src/.test/assets/genSampleBrainAuthUsage';
import { genSampleBrainAuthUsageWindow } from '@src/.test/assets/genSampleBrainAuthUsageWindow';

import { asBrainAuthUsagesOrdered } from './asBrainAuthUsagesOrdered';

/**
 * .what = a read row whose week resets at the given instant
 */
const rowRead = (input: { email: string; weekResetsAt: string }) =>
  genSampleBrainAuthUsage({
    email: input.email,
    status: 'read',
    windows: [
      genSampleBrainAuthUsageWindow({
        slug: 'week',
        usedShare: 0.4,
        resetsAt: input.weekResetsAt,
      }),
    ],
  });

describe('asBrainAuthUsagesOrdered', () => {
  given(
    '[case1] five accounts: two on one weekday, one on a later date but an earlier weekday, one known only by its stale week, one with no week at all',
    () => {
      // 2026-11-23 is a monday
      const wedLate = rowRead({
        email: 'a@example.com',
        weekResetsAt: '2026-11-25T09:00:00.000Z',
      });
      const monNextWeek = rowRead({
        email: 'b@example.com',
        weekResetsAt: '2026-11-30T18:00:00.000Z',
      });
      const wedEarly = rowRead({
        email: 'c@example.com',
        weekResetsAt: '2026-11-25T03:00:00.000Z',
      });
      const unknown = genSampleBrainAuthUsage({
        email: 'f@example.com',
        status: 'unreadable',
      });
      const staleTue = genSampleBrainAuthUsage({
        email: 'g@example.com',
        status: 'revoked',
        weekStale: {
          window: genSampleBrainAuthUsageWindow({
            slug: 'week',
            usedShare: 0.9,
            resetsAt: '2026-11-24T12:00:00.000Z',
          }),
          readAt: '2026-11-20T00:00:00.000Z',
        },
      });

      when('[t0] they are ordered', () => {
        const ordered = asBrainAuthUsagesOrdered({
          usages: [unknown, wedLate, staleTue, monNextWeek, wedEarly],
        });

        then(
          'the point in the week decides, never the countdown: monday next week before wednesday this week',
          () => {
            expect(ordered.map((usage) => usage.email)).toEqual([
              'b@example.com',
              'g@example.com',
              'c@example.com',
              'a@example.com',
              'f@example.com',
            ]);
          },
        );

        then('a row not read now keeps its place by its stale week', () => {
          expect(ordered[1]?.email).toEqual('g@example.com');
        });

        then('an account with no known week reset sorts last', () => {
          expect(ordered.at(-1)?.email).toEqual('f@example.com');
        });
      });
    },
  );

  given('[case2] two accounts whose weeks reset at the same point', () => {
    const later = rowRead({
      email: 'z@example.com',
      weekResetsAt: '2026-11-26T10:00:00.000Z',
    });
    const earlier = rowRead({
      email: 'm@example.com',
      weekResetsAt: '2026-12-03T10:00:00.000Z',
    });

    when('[t0] they are ordered', () => {
      then('the tie falls to the email', () => {
        expect(
          asBrainAuthUsagesOrdered({ usages: [later, earlier] }).map(
            (usage) => usage.email,
          ),
        ).toEqual(['m@example.com', 'z@example.com']);
      });
    });
  });
});
