import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { genSampleMechStrike } from '@src/.test/assets/genSampleMechStrike';
import type { MechInvocationOutcome } from '@src/domain.objects/mech/MechInvocationOutcome';
import type { MechInvocationReport } from '@src/domain.objects/mech/MechInvocationRecord';
import { MechQuarantineOrder } from '@src/domain.objects/mech/MechQuarantineOrder';

import {
  asMechInvocationOutcomeText,
  type MechBreachTold,
} from './asMechInvocationOutcomeText';

const BURN = 'skill://repo=surfschool/role=surfer/skill=wax.board';
const HELLO = 'skill://repo=.this/role=any/skill=say.hello';
const HOOK = 'hook://brain.onStop';
const HERE = { kind: 'here' } as const;
const PACKAGE = { kind: 'package', from: 'surfschool/roles' } as const;

const REPORT: MechInvocationReport = {
  used: {
    time: { wall: 'PT4S', cpu: 'PT3.2S' },
    iron: {
      ram: { size: { max: 'MiB 40', cache: 'B 0' } },
      disk: null,
    },
    proc: { width: 'TASK 1', depth: { max: 'TASK 9' } },
  },
  slowed: { byBudget: { 'iron.cpu.rate': 'PT0.5S' }, byBox: 'PT0.1S' },
  cleanup: {
    left: [],
    freed: { iron: { ram: { size: 'MiB 12' } }, proc: { depth: 'TASK 9' } },
  },
  unkept: [],
  around: {
    load1: 1,
    sums: {
      tree8: '0a1b2c3d',
      role: {
        of: 'surfschool.surfer',
        node: null,
        iron: {
          cpu: { rate: null },
          ram: { size: { now: null, max: 'MiB 512' } },
        },
        proc: { width: null },
      },
      repo: {
        of: '*',
        node: null,
        iron: {
          cpu: { rate: null },
          ram: { size: { now: null, max: 'GiB 2' } },
        },
        proc: { width: null },
      },
    },
    box: null,
    disk: null,
  },
};
const ENDED: MechInvocationOutcome = {
  watch: 'watched',
  how: 'ended',
  exit: 0,
  loss: null,
};
type Ask = Parameters<typeof asMechInvocationOutcomeText>[0];
const getText = (ask: Partial<Ask>): string | null =>
  asMechInvocationOutcomeText({
    skill: BURN,
    trigg: 'call',
    tree: '/a/tree',
    clone: null,
    outcome: ENDED,
    report: REPORT,
    breach: null,
    procs: [],
    home: PACKAGE,
    ...ask,
  });

const COUNTED = {
  kind: 'counted',
  count: 1,
  window: 'PT1H',
  quarantine: null,
} as const;
const CPU: MechBreachTold['breach'] = {
  kind: 'invocation',
  key: 'time.cpu',
  used: 'PT3.1S',
  limit: { value: 'PT3S', from: 'skill' },
};
const THIRD = (
  marker: 'written' | 'unwritten',
  trigg: string,
): MechBreachTold['strike'] => ({
  ...COUNTED,
  count: 3,
  quarantine: {
    by: 'this',
    order: new MechQuarantineOrder({
      skill: BURN,
      trigg,
      clone: null,
      tree: '/a/tree',
      set: {
        occurredAt: asIsoTimeStamp('2026-12-29T14:00:00.000Z'),
        by: { actor: null, clone: null },
      },
      grounds: { strikes: [genSampleMechStrike({ at: '14:00' })] },
      liftedBefore: null,
    }),
    marker:
      marker === 'written'
        ? { kind: 'written', path: '/a/tree/m.json' }
        : { kind: 'unwritten', path: '/run/m.json', cause: 'ENOSPC: no space' },
  },
});

describe('asMechInvocationOutcomeText', () => {
  given('[case1] an end that owes no word', () => {
    when('[t0] it ended by itself, whatever its exit', () => {
      then('naught is said', () => {
        expect(getText({})).toEqual(null);
        expect(getText({ outcome: { ...ENDED, exit: 2 } })).toEqual(null);
      });
    });
  });

  given('[case2] a breach', () => {
    const outcome = {
      watch: 'watched',
      how: 'cancelled',
      cause: 'time.cpu',
    } as const;
    const cases: [string, Partial<Ask>][] = [
      [
        'its first strike, of a package',
        { breach: { breach: CPU, also: [], strike: COUNTED } },
      ],
      [
        'two keys at once, here',
        {
          skill: HELLO,
          home: HERE,
          breach: {
            breach: CPU,
            also: [
              {
                kind: 'invocation',
                key: 'iron.ram.size',
                used: 'B 53477376',
                limit: { value: 'MiB 50', from: 'role.per.default' },
              },
            ],
            strike: { ...COUNTED, count: 2 },
          },
        },
      ],
      [
        'its third',
        {
          breach: { breach: CPU, also: [], strike: THIRD('written', 'call') },
        },
      ],
      [
        'its third on a hook, on a full disk',
        {
          trigg: HOOK,
          breach: { breach: CPU, also: [], strike: THIRD('unwritten', HOOK) },
        },
      ],
      [
        'one more after the third',
        {
          breach: {
            breach: CPU,
            also: [],
            strike: { ...COUNTED, count: 4, quarantine: { by: 'earlier' } },
          },
        },
      ],
      [
        'one from before a lift',
        { breach: { breach: CPU, also: [], strike: { kind: 'lifted' } } },
      ],
      [
        'one of an event that is tried again',
        {
          trigg: 'sock://github.events',
          breach: { breach: CPU, also: [], strike: { kind: 'spared' } },
        },
      ],
      [
        'one that the disk would not take',
        {
          breach: {
            breach: CPU,
            also: [],
            strike: {
              kind: 'lost',
              dir: '/a/tree/.agent/.cache/mech/quarantine',
              cause: 'ENOSPC: no space left on device, write',
            },
          },
        },
      ],
    ];
    for (const [title, ask] of cases)
      when(`it is ${title}`, () => {
        then('it says what, how much, whose, and the cure', () => {
          expect(getText({ outcome, ...ask })).toMatchSnapshot();
        });
      });
  });

  given('[case3] a limit of each layer', () => {
    for (const from of [
      'entry',
      'skill',
      'role.per.default',
      'repo.per.default',
      'role.per.maximum',
      'repo.per.maximum',
      'repo.trigg',
    ] as const)
      when(`it is set by ${from}`, () => {
        then('the last branch says where to raise it', () => {
          const texts = [HERE, PACKAGE].flatMap((home) => [
            getText({
              skill: home.kind === 'here' ? HELLO : BURN,
              home,
              breach: {
                breach: { ...CPU, limit: { value: 'PT3S', from } },
                also: [],
                strike: COUNTED,
              },
            }),
          ]);
          expect(
            texts
              .flatMap((text) => text?.split('\n') ?? [])
              .filter((line) => /key =|fix:|raise|budget of its/.test(line))
              .join('\n'),
          ).toMatchSnapshot();
        });
      });
  });

  given('[case4] what it left', () => {
    const PROC = { pid: 42, ageMs: 900, command: 'sleep 30', listens: [] };
    const breach: MechBreachTold = {
      breach: { kind: 'orphan' },
      also: [],
      strike: COUNTED,
    };
    const cases: [string, Partial<Ask>][] = [
      ['a process, by a package', { procs: [PROC] }],
      [
        'a listener, by a skill of this repo',
        {
          skill: HELLO,
          home: HERE,
          procs: [
            { ...PROC, command: 'node serve.js', listens: ['port 3000'] },
            { ...PROC, pid: 43 },
          ],
        },
      ],
      ['a process, by a hook', { trigg: HOOK, procs: [PROC] }],
    ];
    for (const [title, ask] of cases)
      when(`it is ${title}`, () => {
        then('it names each, and what would keep one up', () => {
          expect(getText({ breach, ...ask })).toMatchSnapshot();
        });
      });
  });

  given('[case5] an end that was no fault of its own', () => {
    const outcomes: MechInvocationOutcome[] = [
      { watch: 'watched', how: 'lost' },
      { watch: 'watched', how: 'timedout' },
      { watch: 'watched', how: 'cancelled', cause: 'interrupted' },
      { watch: 'watched', how: 'cancelled', cause: 'box-kill' },
      {
        watch: 'watched',
        how: 'cancelled',
        cause: 'role-spent',
        spentBy: 'self',
      },
      {
        watch: 'watched',
        how: 'cancelled',
        cause: 'repo-spent',
        spentBy: 'peers',
      },
      { watch: 'watched', how: 'refused', cause: 'skill-full' },
      { watch: 'watched', how: 'refused', cause: 'role-full' },
      { watch: 'watched', how: 'refused', cause: 'repo-full' },
      { watch: 'watched', how: 'refused', cause: 'keeper-in-fence' },
    ];
    for (const outcome of outcomes)
      when(`it is ${Object.values(outcome).slice(1).join(' ')}`, () => {
        then('it says so, and that it strikes no one', () => {
          expect(getText({ outcome })).toMatchSnapshot();
        });
      });
  });
});
