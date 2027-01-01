import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { genSampleMechAlives } from '@src/.test/assets/genSampleMechAlives';
import { genSampleMechReport } from '@src/.test/assets/genSampleMechReport';
import { genSampleMechStrike } from '@src/.test/assets/genSampleMechStrike';
import { asClockTimesMasked } from '@src/.test/infra/asClockTimesMasked';
import { MechQuarantineOrder } from '@src/domain.objects/mech/MechQuarantineOrder';

import { asMechBreachText, type MechBreachTold } from './asMechBreachText';
import { asMechInTheWayNodes } from './asMechInTheWayNodes';

const BURN = 'skill://repo=surfschool/role=surfer/skill=wax.board';
const HELLO = 'skill://repo=.this/role=any/skill=say.hello';
const HOOK = 'hook://brain.onStop';
const HERE = { kind: 'here' } as const;
const PACKAGE = { kind: 'package', from: 'surfschool/roles' } as const;

const REPORT = genSampleMechReport();
type Ask = Parameters<typeof asMechBreachText>[0];
const getText = (ask: Omit<Partial<Ask>, 'call'> & Pick<Ask, 'told'>): string =>
  asMechBreachText({
    skill: BURN,
    trigg: 'call',
    call: 'rhx wax.board --grain fine',
    home: PACKAGE,
    reach: { tree: '/a/tree', clone: null },
    report: REPORT,
    procs: [],
    inTheWay: [],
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

describe('asMechBreachText', () => {
  given('[case1] a breach', () => {
    const cases: [string, Parameters<typeof getText>[0]][] = [
      [
        'its first strike, of a package',
        { told: { breach: CPU, also: [], strike: COUNTED } },
      ],
      [
        'two keys at once, here',
        {
          skill: HELLO,
          home: HERE,
          told: {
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
          told: { breach: CPU, also: [], strike: THIRD('written', 'call') },
        },
      ],
      [
        'its third on a hook, on a full disk',
        {
          trigg: HOOK,
          told: { breach: CPU, also: [], strike: THIRD('unwritten', HOOK) },
        },
      ],
      [
        'one more after the third',
        {
          told: {
            breach: CPU,
            also: [],
            strike: { ...COUNTED, count: 4, quarantine: { by: 'earlier' } },
          },
        },
      ],
      [
        'one from before a lift',
        { told: { breach: CPU, also: [], strike: { kind: 'lifted' } } },
      ],
      [
        'one of an event that is tried again',
        {
          trigg: 'sock://github.events',
          told: { breach: CPU, also: [], strike: { kind: 'spared' } },
        },
      ],
      [
        'a width that is full, of one that hangs and one just begun',
        {
          report: null,
          told: {
            breach: {
              kind: 'invocation',
              key: 'proc.width',
              used: 'TASK 2',
              limit: { value: 'TASK 2', from: 'skill' },
            },
            also: [],
            strike: COUNTED,
          },
          inTheWay: asMechInTheWayNodes({
            alive: genSampleMechAlives({ count: 2 }),
            now: asIsoTimeStamp('2026-12-29T14:01:02.000Z'),
          }),
        },
      ],
      [
        'one that the disk would not take',
        {
          told: {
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
    cases.forEach(([title, ask], index) =>
      when(`[t${index}] it is ${title}`, () => {
        then('it says what, how much, whose, and the cure', () => {
          expect(asClockTimesMasked(getText(ask))).toMatchSnapshot();
        });
      }),
    );
  });

  given('[case2] a limit of each layer', () => {
    (
      [
        'trigg',
        'skill',
        'role.per.default',
        'repo.per.default',
        'role.per.maximum',
        'repo.per.maximum',
        'repo.trigg',
      ] as const
    ).forEach((from, index) =>
      when(`[t${index}] it is set by ${from}`, () => {
        then('the last branch says where to raise it', () => {
          const texts = [HERE, PACKAGE].flatMap((home) => [
            getText({
              skill: home.kind === 'here' ? HELLO : BURN,
              home,
              told: {
                breach: { ...CPU, limit: { value: 'PT3S', from } },
                also: [],
                strike: COUNTED,
              },
            }),
          ]);
          expect(
            texts
              .flatMap((text) => text.split('\n'))
              .filter((line) => /key =|solve =|raise|budget of its/.test(line))
              .join('\n'),
          ).toMatchSnapshot();
        });
      }),
    );
  });

  given('[case3] what it left', () => {
    const PROC = { pid: 42, command: 'sleep 30', listens: [] };
    const told: MechBreachTold = {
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
    cases.forEach(([title, ask], index) =>
      when(`[t${index}] it is ${title}`, () => {
        then('it names each, and what would keep one up', () => {
          expect(getText({ told, ...ask })).toMatchSnapshot();
        });
      }),
    );
  });

  given('[case4] a hook that its address names by a hash alone', () => {
    when('[t0] it breaches', () => {
      then(
        'the command is told beside it, and a skill has no such line',
        () => {
          const told = { breach: CPU, also: [], strike: COUNTED };
          const text = getText({
            skill: 'shell://repo=.this/role=any/call=0a1b2c3d',
            trigg: HOOK,
            home: HERE,
            told,
          });
          expect(text).toContain('its call = rhx wax.board --grain fine');
          expect(getText({ told })).not.toContain('its call');
          expect(asClockTimesMasked(text)).toMatchSnapshot();
        },
      );
    });
  });
});
