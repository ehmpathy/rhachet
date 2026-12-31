import { toMilliseconds } from 'iso-time';

import { genSampleMechRecord } from '@src/.test/assets/genSampleMechRecord';
import type { MechBoxUse } from '@src/domain.objects/mech/MechInvocationRecord';

import {
  genMechStatisticsTally,
  MECH_STATISTICS_BY,
  type MechStatisticsBy,
  type MechStatisticsWhose,
  type MechTotals,
} from './genMechStatisticsTally';

const WAX = 'skill://repo=surfschool/role=surfer/skill=wax.board';
const HELLO = 'skill://repo=.this/role=any/skill=say.hello';
const RECORDS = [
  genSampleMechRecord({ at: '14:00', cpu: 'PT1S', clone: 'c1' }),
  genSampleMechRecord({ at: '14:01', cpu: 'PT2S', clone: 'c2' }),
  genSampleMechRecord({
    at: '14:02',
    cpu: 'PT9S',
    clone: 'c2',
    depth: 'TASK 12',
    invoked: { skill: HELLO, trigg: 'hook://brain.onTool', invoke: 'rhx x' },
  }),
  genSampleMechRecord({
    at: '14:03',
    outcome: { watch: 'watched', how: 'refused', cause: 'quarantined' },
  }),
];

const getAll = (by: MechStatisticsBy, records = RECORDS) => {
  const tally = genMechStatisticsTally({
    by,
    keepers: [{ skill: WAX, reason: 'the wax stays warm' }],
  });
  for (const record of records) tally.add(record);
  return tally.get();
};

const asCpuMs = (totals: Pick<MechTotals, 'time'>): number =>
  toMilliseconds(totals.time.cpu);

describe('genMechStatisticsTally', () => {
  const EXPECTED: Record<MechStatisticsBy, [MechStatisticsWhose, number][]> = {
    skill: [
      [{ by: 'skill', skill: HELLO, keeper: null }, 9000],
      [
        { by: 'skill', skill: WAX, keeper: { reason: 'the wax stays warm' } },
        3000,
      ],
    ],
    trigg: [
      [{ by: 'trigg', trigg: 'hook://brain.onTool' }, 9000],
      [{ by: 'trigg', trigg: 'call' }, 3000],
    ],
    clone: [
      [{ by: 'clone', clone: 'c2' }, 11_000],
      [{ by: 'clone', clone: 'c1' }, 1000],
      [{ by: 'clone', clone: null }, 0],
    ],
    role: [
      [{ by: 'role', role: { repo: '.this', role: 'any' } }, 9000],
      [{ by: 'role', role: { repo: 'surfschool', role: 'surfer' } }, 3000],
    ],
  };
  MECH_STATISTICS_BY.forEach((by) =>
    test(`by ${by}: the most cpu first, and the parts add up to the whole`, () => {
      const { ranked } = getAll(by);
      expect(
        ranked.flatMap(({ whose, totals }) => [[whose, asCpuMs(totals)]]),
      ).toEqual(EXPECTED[by]);
      for (const { totals, parts } of ranked) {
        expect(
          parts.reduce((sum, one) => sum + asCpuMs(one.totals), 0),
        ).toEqual(asCpuMs(totals));
        expect(
          parts.reduce((sum, one) => sum + one.totals.invocations, 0),
        ).toEqual(totals.invocations);
      }
    }),
  );

  test('a refused one is counted, and has no cost', () => {
    const [, wax] = getAll('skill').ranked;
    expect(wax?.totals).toMatchObject({
      invocations: 3,
      refused: 1,
      unmeasured: 0,
      depthMost: 3,
    });
  });

  test('🔴 what a keeper kept up is apart: on no trigg and no clone', () => {
    const asBox = (cpu: 'PT1S' | 'PT11S'): MechBoxUse => ({
      node: 'b007.7',
      time: { cpu },
      iron: { ram: { size: { now: 'GiB 1', max: 'GiB 1', cache: null } } },
      proc: { depth: { now: 'TASK 9', max: 'TASK 9' } },
      slowed: { byBudget: {} },
    });
    const records = [
      genSampleMechRecord({ at: '14:00', cpu: 'PT0.1S', box: asBox('PT1S') }),
      genSampleMechRecord({ at: '15:00', cpu: 'PT0.1S', box: asBox('PT11S') }),
    ];
    for (const by of MECH_STATISTICS_BY) {
      const { ranked, keptUp } = getAll(by, records);
      expect(ranked[0]?.totals.time.cpu).toEqual('PT0.2S');
      expect(keptUp).toEqual([{ skill: WAX, time: { cpu: 'PT10S' } }]);
    }
  });
});
