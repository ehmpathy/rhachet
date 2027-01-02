import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { asMechSockRoundPlan } from './asMechSockRoundPlan';

const genPair = (of: {
  name: string;
  minute: number;
  waitsFor?: 'room' | 'naught';
  widths?: string[];
}) => ({
  name: of.name,
  widths: of.widths ?? ['repo', 'surfer', 'wax'],
  waitsFor: of.waitsFor ?? ('room' as const),
  since: asIsoTimeStamp(new Date(Date.UTC(2026, 4, 4, 7, of.minute))),
});

const asNames = (plan: ReturnType<typeof planOf>) => ({
  start: plan.start.flatMap(({ name }) => [name]),
  wait: plan.wait.flatMap(({ pair, short }) => [`${pair.name} at ${short}`]),
});
const planOf = asMechSockRoundPlan<ReturnType<typeof genPair>>;

describe('asMechSockRoundPlan', () => {
  given('[case1] three pairs that wait for room', () => {
    const pairs = [
      genPair({ name: 'third', minute: 30 }),
      genPair({ name: 'first', minute: 10 }),
      genPair({ name: 'second', minute: 20 }),
    ];

    when('[t0] one place is free at the skill, more at its role', () => {
      const plan = planOf({ pairs, free: { repo: null, surfer: 5, wax: 1 } });
      then('the oldest starts, and the rest wait at the skill', () =>
        expect(asNames(plan)).toEqual({
          start: ['first'],
          wait: ['second at wax', 'third at wax'],
        }),
      );
      then('what is left is told', () =>
        expect(plan.free).toEqual({ repo: null, surfer: 4, wax: 0 }),
      );
    });

    when('[t1] none is free at the role', () => {
      then('all wait there', () =>
        expect(
          asNames(planOf({ pairs, free: { repo: null, surfer: 0, wax: 9 } })),
        ).toEqual({
          start: [],
          wait: ['first at surfer', 'second at surfer', 'third at surfer'],
        }),
      );
    });

    when('[t2] no width has a limit', () => {
      then('all start', () =>
        expect(
          asNames(
            planOf({ pairs, free: { repo: null, surfer: null, wax: null } }),
          ).start,
        ).toEqual(['first', 'second', 'third']),
      );
    });

    when('[t3] a pair with a new event is beside them', () => {
      const fresh = genPair({ name: 'new', minute: 40, waitsFor: 'naught' });
      then('it starts whatever the room is, and is counted', () => {
        const all = [...pairs, fresh];
        expect(
          asNames(
            planOf({ pairs: all, free: { repo: null, surfer: 2, wax: 9 } }),
          ),
        ).toEqual({
          start: ['new', 'first'],
          wait: ['second at surfer', 'third at surfer'],
        });
        expect(
          asNames(
            planOf({ pairs: all, free: { repo: 0, surfer: null, wax: null } }),
          ).start,
        ).toEqual(['new']);
      });
      then('with no place free, one it gives back frees none', () => {
        const none = { repo: 0, surfer: null, wax: null };
        const { wait, free } = planOf({ pairs: [...pairs, fresh], free: none });
        const again = planOf({
          pairs: wait.flatMap(({ pair }) => [pair]),
          free: { ...free, repo: (free['repo'] ?? 0) + 1 },
        });
        expect(asNames(again)).toEqual({
          start: [],
          wait: ['first at repo', 'second at repo', 'third at repo'],
        });
      });
    });
  });

  given('[case2] pairs of two triggs, each with a width of its own', () => {
    const pairs = [
      genPair({ name: 'wax', minute: 10 }),
      genPair({
        name: 'tide',
        minute: 20,
        widths: ['repo', 'surfer', 'tide'],
      }),
    ];
    when('[t0] the older one has no room at its own', () => {
      then('the younger starts all the same', () =>
        expect(
          asNames(
            planOf({ pairs, free: { repo: 1, surfer: 1, wax: 0, tide: 1 } }),
          ),
        ).toEqual({ start: ['tide'], wait: ['wax at wax'] }),
      );
    });
  });
});
