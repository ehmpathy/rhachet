import { asIsoTimeStamp, type IsoDuration } from 'iso-time';

import type { MechBoxLook } from '@src/domain.objects/mech/MechBoxLook';

import { asBoxCpuRise } from './asBoxCpuRise';
import { asBoxSlowed } from './asBoxSlowed';

/** a look at a box, at a time of one day; its cpu and its slowed span are since its node was made */
const genLook = (input: {
  at: string;
  node?: string;
  cpu?: IsoDuration | null;
  slowed?: IsoDuration;
}): MechBoxLook => ({
  observedAt: asIsoTimeStamp(`2026-12-29T${input.at}Z`),
  box: {
    node: input.node ?? 'a',
    time: { cpu: input.cpu ?? null },
    iron: { ram: { size: { now: null, max: null, cache: null } } },
    proc: { depth: { now: null, max: null } },
    slowed: {
      byBudget: input.slowed ? { 'iron.cpu.rate': input.slowed } : {},
    },
  },
});

const CASES_OF_RISE: {
  description: string;
  looks: MechBoxLook[];
  expect: ReturnType<typeof asBoxCpuRise>;
}[] = [
  {
    description: 'from the first look to the last, whatever order they come in',
    looks: [
      genLook({ at: '14:02:00', cpu: 'PT70S' }),
      genLook({ at: '14:00:00', cpu: 'PT10S' }),
    ],
    expect: { cpu: 'PT1M', cores: 0.5 },
  },
  {
    description: 'looks under a minute apart have no rate, and still a sum',
    looks: [
      genLook({ at: '14:00:00', cpu: 'PT10S' }),
      genLook({ at: '14:00:59', cpu: 'PT20S' }),
    ],
    expect: { cpu: 'PT10S', cores: null },
  },
  {
    description: 'each node by itself: a sum of all, and the highest rate',
    looks: [
      genLook({ at: '14:00:00', cpu: 'PT0S' }),
      genLook({ at: '14:01:00', cpu: 'PT30S' }),
      genLook({ at: '15:00:00', node: 'b', cpu: 'PT0S' }),
      genLook({ at: '15:01:00', node: 'b', cpu: 'PT1M' }),
    ],
    expect: { cpu: 'PT90S', cores: 1 },
  },
  {
    description:
      'a clock that was set back hides no cpu, and its span is no rate',
    looks: [
      genLook({ at: '14:05:00', cpu: 'PT10S' }),
      genLook({ at: '14:00:00', cpu: 'PT20S' }),
    ],
    expect: { cpu: 'PT10S', cores: null },
  },
  {
    description: 'looks at a box that burned naught: a rate of naught',
    looks: [
      genLook({ at: '14:05:00', cpu: 'PT10S' }),
      genLook({ at: '14:00:00', cpu: 'PT10S' }),
    ],
    expect: { cpu: 'PT0S', cores: 0 },
  },
  {
    description: 'one look, or a kernel with no count: naught is known',
    looks: [
      genLook({ at: '14:00:00', cpu: 'PT10S' }),
      genLook({ at: '14:05:00', cpu: null }),
    ],
    expect: { cpu: 'PT0S', cores: null },
  },
  {
    description: 'no look at all',
    looks: [],
    expect: { cpu: 'PT0S', cores: null },
  },
];

describe('asBoxCpuRise', () => {
  CASES_OF_RISE.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asBoxCpuRise({ looks: thisCase.looks })).toEqual(thisCase.expect);
    }),
  );
});

describe('asBoxSlowed', () => {
  test('each node from its own start: the last less the first, in all', () => {
    const looks = [
      genLook({ at: '14:00:00', slowed: 'PT10S' }),
      genLook({ at: '14:05:00', slowed: 'PT15S' }),
      genLook({ at: '15:00:00', node: 'b', slowed: 'PT1S' }),
      genLook({ at: '15:05:00', node: 'b', slowed: 'PT3S' }),
      genLook({ at: '16:00:00', node: 'c' }),
    ];
    expect(asBoxSlowed({ looks })).toEqual('PT7S');
  });
  test('one look alone is no rise', () => {
    const looks = [genLook({ at: '14:00:00', slowed: 'PT10S' })];
    expect(asBoxSlowed({ looks })).toEqual('PT0S');
    expect(asBoxSlowed({ looks: [] })).toEqual('PT0S');
  });
});
