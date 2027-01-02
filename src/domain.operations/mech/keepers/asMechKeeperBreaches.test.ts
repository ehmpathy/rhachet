import { addDuration, asIsoTimeStamp, type IsoTimeStamp } from 'iso-time';

import { MechKeeperBox } from '@src/domain.objects/mech/MechKeeperBox';

import {
  asMechKeeperBreaches,
  type MechKeeperBoxTrace,
} from './asMechKeeperBreaches';

const BEGUN = asIsoTimeStamp('2026-10-10T08:00:00.000Z');
const NOW = asIsoTimeStamp('2026-10-10T14:00:00.000Z');
const BOOT = '5f0c1d2e-aaaa-4bbb-8ccc-1234567890ab';
const NONE = { own: 0, role: 0, repo: 0, below: 0 };

/** so many milliseconds after a second in which the box was filled */
const at = (milliseconds: number): IsoTimeStamp =>
  asIsoTimeStamp(addDuration(BEGUN, { milliseconds }));

const genBox = (over: Partial<MechKeeperBox> = {}): MechKeeperBox =>
  new MechKeeperBox({
    skill: 'skill://repo=ehmpathy/role=tester/skill=use.testdb',
    boot: BOOT,
    node: 4021,
    since: asIsoTimeStamp('2026-10-10T07:59:59.000Z'),
    trigg: 'call',
    clone: null,
    readAt: asIsoTimeStamp('2026-10-10T07:59:59.000Z'),
    killed: 0,
    breachAt: null,
    met: NONE,
    cpuBefore: { milliseconds: 9000 },
    ...over,
  });

const genTrace = (
  over: Partial<MechKeeperBoxTrace> = {},
): MechKeeperBoxTrace => ({
  boot: BOOT,
  node: 4021,
  ram: { killed: 0, met: NONE },
  ramMost: 512 * 1024 * 1024,
  tasks: { peak: 3, most: 33 },
  killsAt: [],
  ...over,
});

const own = (count: number) => ({ ...NONE, own: count });
const everyFiveSeconds = Array.from({ length: 36 }, (_, index) =>
  at(index * 5_000),
);

const TEST_CASES: {
  description: string;
  given: { box?: Partial<MechKeeperBox>; trace: Partial<MechKeeperBoxTrace> };
  expect: { breaches: string[]; unkept?: string[]; breachAt?: string | null };
}[] = [
  {
    description: 'naught rose: no breach',
    given: { trace: {} },
    expect: { breaches: [], breachAt: null },
  },
  {
    description: 'one kill is one breach, at its own time',
    given: { trace: { ram: { killed: 1, met: own(1) }, killsAt: [at(7)] } },
    expect: {
      breaches: [`strike ram ${at(7)} TASK 1 5f0c1d2e.4021.ram.${at(7)}`],
      breachAt: at(7),
    },
  },
  {
    description: 'three workers within a second are one breach',
    given: {
      trace: {
        ram: { killed: 3, met: own(1) },
        killsAt: [at(0), at(400), at(900)],
      },
    },
    expect: {
      breaches: [`strike ram ${at(0)} TASK 3 5f0c1d2e.4021.ram.${at(0)}`],
    },
  },
  {
    description: 'three leaks hours apart, all in one read, are three',
    given: {
      trace: {
        ram: { killed: 4, met: own(3) },
        killsAt: [at(0), at(7_200_000), at(14_400_000)],
      },
    },
    expect: {
      breaches: [
        `strike ram ${at(0)} TASK 1 5f0c1d2e.4021.ram.${at(0)}`,
        `strike ram ${at(7_200_000)} TASK 1 5f0c1d2e.4021.ram.${at(7_200_000)}`,

        // four were ended and three lines tell of it: what no line has goes on the last
        `strike ram ${at(14_400_000)} TASK 2 5f0c1d2e.4021.ram.${at(14_400_000)}`,
      ],
    },
  },
  {
    description: 'two lines a whole minute apart are two breaches',
    given: {
      trace: { ram: { killed: 2, met: own(2) }, killsAt: [at(0), at(60_000)] },
    },
    expect: {
      breaches: [
        `strike ram ${at(0)} TASK 1 5f0c1d2e.4021.ram.${at(0)}`,
        `strike ram ${at(60_000)} TASK 1 5f0c1d2e.4021.ram.${at(60_000)}`,
      ],
    },
  },
  {
    description: 'and a millisecond less apart, one',
    given: {
      trace: { ram: { killed: 2, met: own(2) }, killsAt: [at(0), at(59_999)] },
    },
    expect: {
      breaches: [`strike ram ${at(0)} TASK 2 5f0c1d2e.4021.ram.${at(0)}`],
    },
  },
  {
    description:
      'a kill within a minute of a breach that was read is part of it',
    given: {
      box: {
        killed: 1,
        met: own(1),
        breachAt: at(0),
        readAt: at(10_000),
      },
      trace: { ram: { killed: 2, met: own(2) }, killsAt: [at(0), at(30_000)] },
    },
    expect: { breaches: [], breachAt: at(0) },
  },
  {
    description:
      'a kill within a minute of a breach from before the box was filled anew: its own',
    given: {
      box: { since: at(10_000), breachAt: at(10_000), readAt: at(10_000) },
      trace: { ram: { killed: 1, met: own(1) }, killsAt: [at(0), at(30_000)] },
    },
    expect: {
      breaches: [
        `strike ram ${at(30_000)} TASK 1 5f0c1d2e.4021.ram.${at(30_000)}`,
      ],
      breachAt: at(30_000),
    },
  },
  {
    description:
      'a box filled anew that did not break since: its older breach is on the line still',
    given: {
      box: { since: at(10_000), breachAt: at(10_000), readAt: at(10_000) },
      trace: {},
    },
    expect: { breaches: [], breachAt: at(10_000) },
  },
  {
    description:
      'a kill hours after a read, whose own line is not there yet: a breach by its count, never the older one',
    given: {
      box: {
        killed: 1,
        met: own(1),
        breachAt: at(0),
        readAt: at(10_000),
      },
      trace: { ram: { killed: 2, met: own(2) }, killsAt: [at(0)] },
    },
    expect: {
      breaches: [`strike ram ${NOW} TASK 1 5f0c1d2e.4021.ram.2`],
      breachAt: NOW,
    },
  },
  {
    description:
      'a node made anew, two ended in one line: the line of the node before is not counted again',
    given: {
      box: { node: 77, killed: 1, breachAt: at(0), readAt: at(10_000) },
      trace: {
        ram: { killed: 2, met: own(1) },
        killsAt: [at(0), at(3_600_000)],
      },
    },
    expect: {
      breaches: [
        `strike ram ${at(3_600_000)} TASK 2 5f0c1d2e.4021.ram.${at(3_600_000)}`,
      ],
    },
  },
  {
    description:
      'a kill each five seconds, for three minutes, is three breaches',
    given: {
      trace: { ram: { killed: 36, met: own(36) }, killsAt: everyFiveSeconds },
    },
    expect: {
      breaches: [0, 60_000, 120_000].flatMap((ms) => [
        `strike ram ${at(ms)} TASK 12 5f0c1d2e.4021.ram.${at(ms)}`,
      ]),
    },
  },
  {
    description:
      'no line in the journal: all of one read is one breach, by its count',
    given: { trace: { ram: { killed: 5, met: own(4) } } },
    expect: {
      breaches: [`strike ram ${NOW} TASK 5 5f0c1d2e.4021.ram.5`],
      breachAt: NOW,
    },
  },
  {
    description:
      'no line, less than a minute after one that was read: that same one',
    given: {
      box: {
        killed: 1,
        met: own(1),
        breachAt: asIsoTimeStamp('2026-10-10T13:59:30.000Z'),
      },
      trace: { ram: { killed: 2, met: own(2) } },
    },
    expect: { breaches: [], breachAt: '2026-10-10T13:59:30Z' },
  },
  {
    description: 'its own limit and a sum, both met: one strike, its own',
    given: {
      trace: {
        ram: { killed: 2, met: { ...NONE, own: 1, role: 1 } },
        killsAt: [at(0), at(3_600_000)],
      },
    },
    expect: {
      breaches: [`strike ram ${at(0)} TASK 2 5f0c1d2e.4021.ram.${at(0)}`],
      breachAt: at(3_600_000),
    },
  },
  {
    description: 'the sum of its role alone: no fault of its own',
    given: {
      trace: {
        ram: { killed: 1, met: { ...NONE, role: 1 } },
        killsAt: [at(0)],
      },
    },
    expect: {
      breaches: [`spared role-spent ${at(0)} 5f0c1d2e.4021.ram.${at(0)}`],
    },
  },
  {
    description: 'the sum of its repo alone: no fault of its own',
    given: {
      trace: {
        ram: { killed: 1, met: { ...NONE, repo: 1 } },
        killsAt: [at(0)],
      },
    },
    expect: {
      breaches: [`spared repo-spent ${at(0)} 5f0c1d2e.4021.ram.${at(0)}`],
    },
  },
  {
    description: 'no limit of ours met: the host ran out',
    given: { trace: { ram: { killed: 1, met: NONE }, killsAt: [at(0)] } },
    expect: {
      breaches: [`spared host-kill ${at(0)} 5f0c1d2e.4021.ram.${at(0)}`],
    },
  },
  {
    description: 'a limit inside the box alone, one that an engine set: none',
    given: {
      trace: {
        ram: { killed: 1, met: { ...NONE, below: 1 } },
        killsAt: [at(0)],
      },
    },
    expect: { breaches: [], breachAt: at(0) },
  },
  {
    description: 'a limit inside that was met before says naught of a kill now',
    given: {
      box: { killed: 1, met: { ...NONE, below: 1 }, breachAt: at(0) },
      trace: {
        ram: { killed: 2, met: { ...NONE, below: 1 } },
        killsAt: [at(0), at(3_600_000)],
      },
    },
    expect: {
      breaches: [
        `spared host-kill ${at(3_600_000)} 5f0c1d2e.4021.ram.${at(3_600_000)}`,
      ],
    },
  },
  {
    description: 'as many tasks as the budget has: none',
    given: { trace: { tasks: { peak: 32, most: 33 } } },
    expect: { breaches: [] },
  },
  {
    description: 'one above it: one, by a name that is the same at each read',
    given: { trace: { tasks: { peak: 33, most: 33 } } },
    expect: { breaches: [`strike depth ${NOW} TASK 33 5f0c1d2e.4021.depth`] },
  },
  {
    description:
      'a kernel with neither figure: no breach, and both are told as unkept',
    given: {
      box: { killed: 2, breachAt: at(0) },
      trace: { ram: null, tasks: { peak: null, most: 33 } },
    },
    expect: { breaches: [], unkept: ['iron.ram.size', 'proc.depth'] },
  },
  {
    description: 'a box with no limit on tasks has none to keep',
    given: { trace: { tasks: { peak: null, most: null } } },
    expect: { breaches: [], unkept: [] },
  },
  {
    description: 'a node made anew is read from zero',
    given: {
      box: { node: 77, killed: 9, met: own(9), breachAt: at(0) },
      trace: { ram: { killed: 1, met: own(1) }, killsAt: [at(5_000)] },
    },
    expect: {
      breaches: [
        `strike ram ${at(5_000)} TASK 1 5f0c1d2e.4021.ram.${at(5_000)}`,
      ],
    },
  },
  {
    description: 'and so is one of another boot',
    given: {
      box: { boot: 'aaaaaaaa-0000', killed: 9, met: own(9) },
      trace: { ram: { killed: 1, met: own(1) }, killsAt: [at(5_000)] },
    },
    expect: {
      breaches: [
        `strike ram ${at(5_000)} TASK 1 5f0c1d2e.4021.ram.${at(5_000)}`,
      ],
    },
  },
];

describe('asMechKeeperBreaches', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const { breaches, unkept, box } = asMechKeeperBreaches({
        box: genBox(thisCase.given.box),
        trace: genTrace(thisCase.given.trace),
        now: NOW,
      });
      const told = breaches.flatMap((one) => [
        one.kind === 'spared'
          ? `spared ${one.cause} ${one.occurredAt} ${one.slug}`
          : one.breach.key === 'proc.depth'
            ? `strike depth ${one.occurredAt} ${one.breach.used} ${one.slug}`
            : `strike ram ${one.occurredAt} ${one.breach.killed} ${one.slug}`,
      ]);
      expect(told).toEqual(thisCase.expect.breaches);
      if (thisCase.expect.unkept)
        expect(unkept).toEqual(thisCase.expect.unkept);
      if (thisCase.expect.breachAt !== undefined)
        expect(box.breachAt).toEqual(thisCase.expect.breachAt);
    }),
  );

  test('a strike has the limit that the kernel kept, as an author writes one', () => {
    const { breaches } = asMechKeeperBreaches({
      box: genBox(),
      trace: genTrace({
        ram: { killed: 1, met: own(1) },
        tasks: { peak: 33, most: 33 },
      }),
      now: NOW,
    });
    expect(
      breaches.flatMap((one) =>
        one.kind === 'strike' ? [one.breach.limit] : [],
      ),
    ).toEqual(['MiB 512', 'TASK 32']);
  });

  test('what was read is not read again', () => {
    const trace = genTrace({
      ram: { killed: 2, met: own(2) },
      killsAt: [at(0), at(3_600_000)],
    });
    const first = asMechKeeperBreaches({ box: genBox(), trace, now: NOW });
    expect(first.breaches).toHaveLength(2);
    const again = asMechKeeperBreaches({ box: first.box, trace, now: NOW });
    expect(again.breaches).toEqual([]);
    expect(again.box).toEqual(first.box);
  });

  test('the cpu before its fill stays with its node, and not with one made anew', () => {
    const cpuOf = (node: number) =>
      asMechKeeperBreaches({
        box: genBox(),
        trace: genTrace({ node }),
        now: NOW,
      }).box.cpuBefore;
    expect(cpuOf(4021)).toEqual({ milliseconds: 9000 });
    expect(cpuOf(77)).toEqual(null);
  });
});
