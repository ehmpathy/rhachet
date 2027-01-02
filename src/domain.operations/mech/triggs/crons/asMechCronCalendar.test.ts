import { asIsoTimeStamp, type IsoDuration } from 'iso-time';
import { given, then, when } from 'test-fns';

import { asMechCronCalendar } from './asMechCronCalendar';
import { asMechCronTick } from './asMechCronTick';
import { asMechCronTicksAround } from './asMechCronTicksAround';
import { getOneMechCronTickCount } from './getOneMechCronTickCount';

const CALENDARS: [IsoDuration, string][] = [
  ['PT1M', '*-*-* *:*:00 UTC'],
  ['PT7M', '*-*-* *:*:00 UTC'],
  ['PT20M', '*-*-* *:00/20:00 UTC'],
  ['PT45M', '*-*-* *:00/15:00 UTC'],
  ['PT90M', '*-*-* *:00/30:00 UTC'],
  ['PT1H', '*-*-* *:00:00 UTC'],
  ['PT5H', '*-*-* *:00:00 UTC'],
  ['PT6H', '*-*-* 00/6:00:00 UTC'],
  ['P1D', '*-*-* 00:00:00 UTC'],
  ['P3D', '*-*-* 00:00:00 UTC'],
  ['P1W', 'Mon *-*-* 00:00:00 UTC'],
  ['P4W', 'Mon *-*-* 00:00:00 UTC'],
];

// 2026-03-02 is a monday
const TICKS: { period: IsoDuration; at: string; tick: string }[] = [
  {
    period: 'PT20M',
    at: '2026-03-02T10:39:59.999Z',
    tick: '2026-03-02T10:20:00.000Z',
  },
  {
    period: 'PT1H',
    at: '2026-03-02T10:00:00.000Z',
    tick: '2026-03-02T10:00:00.000Z',
  },
  {
    period: 'P1D',
    at: '2026-03-02T23:59:00.000Z',
    tick: '2026-03-02T00:00:00.000Z',
  },
  {
    period: 'P1W',
    at: '2026-03-08T23:59:00.000Z',
    tick: '2026-03-02T00:00:00.000Z',
  },
];

describe('asMechCronCalendar', () => {
  given('[case1] each kind of period', () => {
    CALENDARS.forEach(([period, calendar], index) =>
      when(`[t${index}] it is ${String(period)}`, () => {
        then(`its timer wakes at ${calendar}`, () => {
          expect(asMechCronCalendar({ period }).calendar).toEqual(calendar);
        });
      }),
    );
  });
});

describe('asMechCronTicksAround', () => {
  given('[case1] an address, and a time', () => {
    const now = asIsoTimeStamp('2026-03-02T10:39:59.999Z');
    when('[t0] it is a cron', () => {
      then('its last tick and its next are known', () => {
        const ticks = asMechCronTicksAround({ address: 'cron://PT20M', now });
        expect(ticks).toEqual({
          last: asIsoTimeStamp('2026-03-02T10:20:00.000Z'),
          next: asIsoTimeStamp('2026-03-02T10:40:00.000Z'),
        });
      });
    });
    when('[t1] it is no cron, or one with no such period', () => {
      then('there are none', () => {
        ['sock://github.events', 'cron://often'].forEach((address) =>
          expect(asMechCronTicksAround({ address, now })).toEqual(null),
        );
      });
    });
  });
});

describe('asMechCronTick', () => {
  given('[case1] a time, and a period', () => {
    TICKS.forEach(({ period, at, tick }, index) =>
      when(`[t${index}] it is ${at}, each ${String(period)}`, () => {
        then(`its last tick was ${tick}`, () => {
          expect(asMechCronTick({ period, at: asIsoTimeStamp(at) })).toEqual(
            asIsoTimeStamp(tick),
          );
        });
      }),
    );
  });

  given('[case2] a period that no day is a whole number of', () => {
    when('[t0] a week ends amid it', () => {
      then('each tick is 5 hours after the last, over that end too', () => {
        const ticks = Array.from({ length: 72 }, (_, hours) =>
          asMechCronTick({
            period: 'PT5H',
            at: asIsoTimeStamp(new Date(Date.UTC(2026, 2, 7, hours, 30))),
          }),
        );
        const each = [...new Set(ticks)];
        const gaps = each.flatMap((tick, at) => {
          const next = each[at + 1];
          return next ? [(Date.parse(next) - Date.parse(tick)) / 3600_000] : [];
        });
        expect(gaps.length).toBeGreaterThan(12);
        expect(new Set(gaps)).toEqual(new Set([5]));
      });
    });

    when('[t1] a box slept through some of them', () => {
      then('how many there were is known, with the last one', () => {
        const between = (after: string, until: string): number =>
          getOneMechCronTickCount({
            period: 'PT1H',
            after: asIsoTimeStamp(after),
            until: asIsoTimeStamp(until),
          });
        expect(
          between('2026-03-02T10:00:00.000Z', '2026-03-02T14:20:00.000Z'),
        ).toEqual(4);
        expect(
          between('2026-03-02T10:00:00.000Z', '2026-03-02T10:59:00.000Z'),
        ).toEqual(0);
        expect(
          between('2026-03-02T10:00:00.000Z', '2026-03-02T08:00:00.000Z'),
        ).toEqual(0);
      });
    });
  });
});
