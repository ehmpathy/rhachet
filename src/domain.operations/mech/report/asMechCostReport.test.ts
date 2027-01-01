import { genSampleMechRecord } from '@src/.test/assets/genSampleMechRecord';
import {
  MECH_BUDGET_KEYS_LISTED,
  type MechBudgetKey,
  type MechBudgetValues,
} from '@src/domain.objects/mech/MechBudgetKey';
import type { MechBoxUse } from '@src/domain.objects/mech/MechInvocationRecord';
import type { MechLedgerRecord } from '@src/domain.objects/mech/MechLedgerRecord';
import type { MechBudgetChosen } from '@src/domain.operations/mech/budget/getAllMechBudgetsChosen';
import type { MechBudgetLimits } from '@src/domain.operations/mech/budget/getOneMechBudgetForInvocation';

import { asMechCostReport } from './asMechCostReport';
import { genMechCostTally } from './genMechCostTally';

const WAX = 'skill://repo=surfschool/role=surfer/skill=wax.board';

const asChosen = (
  values: MechBudgetValues,
  of: Partial<MechBudgetChosen> = {},
): MechBudgetChosen => {
  const asLimit = <K extends MechBudgetKey>(key: K) => {
    const value: MechBudgetValues[K] = values[key];
    return value === undefined ? null : { value, from: 'skill' as const };
  };
  return {
    mech: WAX,
    trigg: '*',
    invoke: '*',
    role: '*',
    limits: {
      'time.wall': asLimit('time.wall'),
      'time.cpu': asLimit('time.cpu'),
      'iron.cpu.rate': asLimit('iron.cpu.rate'),
      'iron.ram.size': asLimit('iron.ram.size'),
      'iron.disk.size': asLimit('iron.disk.size'),
      'iron.disk.rate': asLimit('iron.disk.rate'),
      'proc.width': asLimit('proc.width'),
      'proc.depth': asLimit('proc.depth'),
    },
    ...of,
  };
};

const getReport = (input: {
  records: MechLedgerRecord[];
  chosen?: MechBudgetChosen[];
  boxes?: { address: string; limits: MechBudgetLimits }[];
  disksUnkept?: { skill: string; key: MechBudgetKey }[];
}) => {
  const tally = genMechCostTally();
  for (const record of input.records) tally.add(record);
  return asMechCostReport({
    tallied: tally.get(),
    chosen: input.chosen ?? [],
    keepers: [],
    boxes: input.boxes ?? [],
    disksUnkept: input.disksUnkept ?? [],
  });
};

/** the figures of one key: of the invocations, and of the box */
const getKey = (
  input: Parameters<typeof getReport>[0] & { key: MechBudgetKey },
) => {
  const keys = getReport(input)[0]?.keys.filter(({ key }) => key === input.key);
  return {
    own: keys?.find(({ of }) => of === 'invocation') ?? null,
    box: keys?.find(({ of }) => of === 'box') ?? null,
  };
};

const asBox = (input: Partial<MechBoxUse> = {}): MechBoxUse => ({
  node: 'b007.7',
  time: { cpu: 'PT10S' },
  iron: {
    ram: { size: { now: 'MiB 900', max: 'MiB 950', cache: 'MiB 10' } },
  },
  proc: { depth: { now: 'TASK 30', max: 'TASK 30' } },
  slowed: { byBudget: {} },
  ...input,
});

describe('asMechCostReport', () => {
  test('each key has a figure of a plain skill, with no budget anywhere', () => {
    const [mech] = getReport({
      records: [
        genSampleMechRecord({
          at: '14:00',
          disk: { size: 'MiB 3', rate: 'MiB/s 1' },
        }),
      ],
    });
    const keys = mech?.keys ?? [];
    expect(keys.flatMap(({ key }) => [key])).toEqual(MECH_BUDGET_KEYS_LISTED);
    for (const one of keys)
      expect(one).toMatchObject({
        of: 'invocation',
        budget: null,
        callout: null,
        max: { neverPast: null },
      });
  });

  test('p95 is the nearest rank, and the max is the most of all', () => {
    const { own } = getKey({
      key: 'time.wall',
      records: Array.from({ length: 20 }, (_, n) =>
        genSampleMechRecord({
          at: `14:${10 + n}`,
          wall: { seconds: n + 1 },
        }),
      ),
    });
    expect(own).toMatchObject({ p95: 'PT19S', max: { seen: 'PT20S' } });
  });

  test('a budget twice the max is far above it; one nearly met is near', () => {
    const records = [genSampleMechRecord({ at: '14:00', cpu: 'PT1S' })];
    const asCallout = (budget: `PT${number}S`) =>
      getKey({
        key: 'time.cpu',
        records,
        chosen: [asChosen({ 'time.cpu': budget })],
      }).own?.callout;
    expect(asCallout('PT2S')).toEqual({ kind: 'far-above', times: 2 });
    expect(asCallout('PT1.9S')).toEqual(null);
    expect(asCallout('PT1.25S')).toEqual({ kind: 'near', share: 0.8 });
  });

  test('🔴 a rate has no callout: how long it slowed them is told instead', () => {
    const { own } = getKey({
      key: 'iron.cpu.rate',
      records: [
        genSampleMechRecord({
          at: '14:00',
          slowed: { 'iron.cpu.rate': 'PT3S' },
        }),
        genSampleMechRecord({
          at: '14:01',
          slowed: { 'iron.cpu.rate': 'PT4S' },
        }),
      ],
      chosen: [asChosen({ 'iron.cpu.rate': 'CORE 8' })],
    });
    expect(own).toMatchObject({ callout: null, slowed: 'PT7S' });
  });

  test('🔴 ram that is near by file cache alone is told apart from near', () => {
    const chosen = [asChosen({ 'iron.ram.size': 'MiB 100' })];
    const asKey = (cache: 'MiB 70' | 'MiB 1') =>
      getKey({
        key: 'iron.ram.size',
        records: [
          genSampleMechRecord({ at: '14:00', ram: { max: 'MiB 95', cache } }),
        ],
        chosen,
      }).own;
    expect(asKey('MiB 70')?.callout).toEqual({
      kind: 'near-by-cache',
      cache: 'MiB 70',
    });
    expect(asKey('MiB 1')?.callout).toMatchObject({ kind: 'near' });
  });

  test('🔴 in a keeper’s box, the keys that limit it have the box’s figure alone', () => {
    const records = [
      genSampleMechRecord({ at: '14:00', box: asBox(), ram: { max: 'MiB 2' } }),
    ];
    const chosen = [
      asChosen({ 'iron.ram.size': 'GiB 1', 'time.wall': 'PT20S' }),
    ];
    const ram = getKey({ key: 'iron.ram.size', records, chosen });
    expect(ram.own).toEqual(null);
    expect(ram.box).toMatchObject({
      max: { seen: 'MiB 900', neverPast: 'MiB 950' },
      callout: { kind: 'near' },
    });
    expect(getKey({ key: 'proc.depth', records, chosen }).box?.max).toEqual({
      seen: 'TASK 30',
      neverPast: null,
    });
    expect(getKey({ key: 'time.wall', records, chosen })).toMatchObject({
      own: { max: { seen: 'PT2S' } },
      box: null,
    });
  });

  test('🔴 this repo’s limit on a trigg is never told as the box’s, and is told not to bind it', () => {
    const records = [genSampleMechRecord({ at: '14:00', box: asBox() })];
    const { limits } = asChosen({ 'iron.ram.size': 'GiB 2' });
    const limited = asChosen({});
    const from = 'repo.trigg';
    const chosen = [
      {
        ...limited,
        limits: {
          ...limited.limits,
          'iron.ram.size': { value: 'MiB 256', from },
          'time.wall': { value: 'PT9S', from },
        },
      } satisfies MechBudgetChosen,
    ];
    const boxes = [{ address: WAX, limits }];
    const { box } = getKey({ key: 'iron.ram.size', records, chosen, boxes });
    expect(box?.budget).toEqual({ value: 'GiB 2', from: 'skill' });
    expect(getReport({ records, chosen, boxes })[0]?.unkept).toEqual([
      { key: 'iron.ram.size', by: 'box' },
    ]);
  });

  test('a disk key that this repo’s `keeper` took out is told by that keeper', () => {
    const [mech] = getReport({
      records: [genSampleMechRecord({ at: '14:00' })],
      disksUnkept: [
        { skill: WAX, key: 'iron.disk.size' },
        { skill: `${WAX}.other`, key: 'iron.disk.rate' },
      ],
    });
    expect(mech?.unkept).toEqual([{ key: 'iron.disk.size', by: 'keeper' }]);
  });

  test('one that may write naught is near only once it wrote', () => {
    const asCallout = (size: 'B 0' | 'B 9') =>
      getKey({
        key: 'iron.disk.size',
        records: [
          genSampleMechRecord({ at: '14:00', disk: { size, rate: 'B/s 0' } }),
        ],
        chosen: [asChosen({ 'iron.disk.size': 'B 0' })],
      }).own?.callout;
    expect(asCallout('B 0')).toEqual(null);
    expect(asCallout('B 9')).toEqual({ kind: 'near', share: 1 });
  });

  test('🔴 a keeper that ran out of a box too has both, and the callout goes by the higher', () => {
    const { own, box } = getKey({
      key: 'iron.ram.size',
      records: [
        genSampleMechRecord({ at: '14:00', ram: { max: 'MiB 900' } }),
        genSampleMechRecord({
          at: '14:01',
          box: asBox({
            iron: {
              ram: { size: { now: 'MiB 40', max: 'MiB 40', cache: 'MiB 1' } },
            },
          }),
        }),
      ],
      chosen: [asChosen({ 'iron.ram.size': 'GiB 1' })],
    });
    expect(own?.callout).toMatchObject({ kind: 'near' });
    expect(box?.callout).toEqual(null);
  });

  test('two invocations of a keeper that end 10 ms apart say naught of its rate', () => {
    const { box } = getKey({
      key: 'iron.cpu.rate',
      records: [
        genSampleMechRecord({ at: '14:00', box: asBox() }),
        genSampleMechRecord({
          at: '14:00',
          slug: 'one-more',
          box: asBox({ time: { cpu: 'PT10.4S' } }),
        }),
      ],
    });
    expect(box).toEqual(null);
  });

  test('a box’s rate is over the span between its reads, never between two ends', () => {
    // a gate that died leaves its figures to whoever comes by, minutes after it ended
    const { box } = getKey({
      key: 'iron.cpu.rate',
      records: [
        genSampleMechRecord({ at: '14:00', box: asBox() }),
        {
          ...genSampleMechRecord({
            at: '14:04',
            slug: 'one-more',
            box: asBox({ time: { cpu: 'PT70S' } }),
          }),
          occurredAt: genSampleMechRecord({ at: '14:01' }).occurredAt,
        },
      ],
    });
    expect(box?.max?.seen).toEqual('CORE 0.25');
  });

  test('a server slowed all night, with no invocation at work, says for how long', () => {
    const { box } = getKey({
      key: 'iron.cpu.rate',
      records: [
        genSampleMechRecord({
          at: '01:00',
          box: asBox({ slowed: { byBudget: { 'iron.cpu.rate': 'PT1S' } } }),
        }),
        genSampleMechRecord({
          at: '05:00',
          box: asBox({
            time: { cpu: 'PT4H' },
            slowed: { byBudget: { 'iron.cpu.rate': 'PT61S' } },
          }),
        }),
      ],
    });
    expect(box?.slowed).toEqual('PT1M');
  });

  test('its budget is the first that fits: of its own trigg, of its role, of the repo', () => {
    const cron = {
      skill: WAX,
      trigg: 'cron://PT1H',
      invoke: 'rhx wax.board --thin',
      trigg8: '5c1f09aa',
    } as const;
    const records = [genSampleMechRecord({ at: '14:00', invoked: cron })];
    const ofTrigg = asChosen(
      { 'time.wall': 'PT1M' },
      { trigg: cron.trigg, invoke: cron.invoke },
    );
    const ofOther = asChosen(
      { 'time.wall': 'PT2M' },
      { trigg: cron.trigg, invoke: 'rhx wax.board --thick' },
    );
    const ofRole = asChosen(
      { 'time.wall': 'PT3M' },
      { mech: 'repo=surfschool/role=surfer/*' },
    );
    const ofRepo = asChosen({ 'time.wall': 'PT4M' }, { mech: '*' });
    const asWall = (chosen: MechBudgetChosen[]) =>
      getKey({ key: 'time.wall', records, chosen }).own?.budget?.value;
    expect(asWall([ofOther, ofTrigg, ofRole, ofRepo])).toEqual('PT1M');
    expect(asWall([ofOther, ofRole, ofRepo])).toEqual('PT3M');
    expect(asWall([ofOther, ofRepo])).toEqual('PT4M');
    expect(asWall([ofOther])).toEqual(undefined);
  });

  test('refused and unmeasured are counted apart, never read as zero', () => {
    const [mech] = getReport({
      records: [
        genSampleMechRecord({ at: '14:00', cpu: 'PT1S' }),
        genSampleMechRecord({
          at: '14:01',
          outcome: { watch: 'watched', how: 'refused', cause: 'quarantined' },
        }),
        genSampleMechRecord({ at: '14:02', cpu: null }),
      ],
    });
    expect(mech).toMatchObject({ invocations: 3, refused: 1, unmeasured: 1 });
    expect(mech?.keys.find(({ key }) => key === 'time.cpu')).toMatchObject({
      p95: 'PT1S',
      max: { seen: 'PT1S' },
    });
  });

  test('what it left alive is counted by program, once per invocation', () => {
    const [mech] = getReport({
      records: [
        genSampleMechRecord({
          at: '14:00',
          left: ['node watch.js', 'node watch.js'],
        }),
        genSampleMechRecord({
          at: '14:01',
          left: ['node watch.js', 'sleep 60'],
        }),
        genSampleMechRecord({ at: '14:02' }),
      ],
    });
    expect(mech).toMatchObject({
      leftIn: 2,
      left: [
        { program: 'node watch.js', count: 2 },
        { program: 'sleep 60', count: 1 },
      ],
    });
  });
});
