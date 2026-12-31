import { type IsoDuration, toMilliseconds } from 'iso-time';

import type { MechBoxLook } from '@src/domain.objects/mech/MechBoxLook';
import type { MechRateKey } from '@src/domain.objects/mech/MechBudgetKey';
import type { MechInvocationRecord } from '@src/domain.objects/mech/MechInvocationRecord';
import type { MechLedgerRecord } from '@src/domain.objects/mech/MechLedgerRecord';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asQuantCount } from '@src/infra/quant/asQuantCount';
import { asIsoDurationOfMs } from '@src/infra/time/asIsoDurationOfMs';
import { genLookupMade } from '@src/utils/genLookupMade';

import { asBoxCpuRise } from './asBoxCpuRise';
import type { MechBoxLookOf } from './getAllMechBoxLooks';
import type { MechKeeperFound } from './getAllMechKeepersOfRoles';
import { getAllMechRatesSlowed } from './getAllMechRatesSlowed';

/**
 * .what = whom a report ranks: the skills, the triggs, the clones, or the roles
 */
export const MECH_STATISTICS_BY = ['skill', 'trigg', 'clone', 'role'] as const;
export type MechStatisticsBy = (typeof MECH_STATISTICS_BY)[number];

/**
 * .what = what some invocations add up to
 */
export interface MechTotals {
  invocations: number;
  refused: number;
  unmeasured: number;
  strikes: number;
  time: { cpu: IsoDuration; wall: IsoDuration };
  depthMost: number;
  slowed: { byBudget: Partial<Record<MechRateKey, IsoDuration>> };
}

/** the same while it is still added to, its spans in ms */
interface MechTotalsCounted extends Omit<MechTotals, 'time' | 'slowed'> {
  ms: {
    cpu: number;
    wall: number;
    slowed: Partial<Record<MechRateKey, number>>;
  };
}

/**
 * .what = whose totals they are, by what the report ranks
 */
export type MechStatisticsWhose =
  /** why it is a keeper; null where it is none */
  | { by: 'skill'; skill: string; keeper: { reason: string } | null }
  | { by: 'trigg'; trigg: string }

  /** a clone's serial; null where none invoked it: a person did, or a trigg */
  | { by: 'clone'; clone: string | null }

  /** null for what is no role's */
  | { by: 'role'; role: RoleLinkRef | null };

/**
 * .what = one of whom a report ranks, with each skill on each trigg it is made of
 */
export interface MechStatisticsOf {
  whose: MechStatisticsWhose;
  totals: MechTotals;
  parts: { skill: string; trigg: string; totals: MechTotals }[];
}

/**
 * .what = the records of a span, one at a time → who spent the most
 * .why = whoever asks why a box is slow reads who spent it, by whichever name they know
 *
 * .note = what a keeper kept up is apart, by its skill: no trigg and no clone owns it, so neither is
 *   charged for a server that a call only began (F330)
 */
export const genMechStatisticsTally = (input: {
  by: MechStatisticsBy;
  keepers: MechKeeperFound[];
}): {
  add: (record: MechLedgerRecord) => void;
  addLook: (one: Pick<MechBoxLookOf, 'skill' | 'look'>) => void;
  get: () => {
    ranked: MechStatisticsOf[];
    keptUp: { skill: string; time: { cpu: IsoDuration } }[];
  };
} => {
  const tallies = genLookupMade({
    make: (whose: MechStatisticsWhose) => ({
      whose,
      totals: genTotals(),
      parts: genLookupMade({
        make: (part: { skill: string; trigg: string }) => ({
          ...part,
          totals: genTotals(),
        }),
      }),
    }),
  });
  const boxes = genLookupMade({
    make: (skill: string): { skill: string; looks: MechBoxLook[] } => ({
      skill,
      looks: [],
    }),
  });
  return {
    add: (record) => {
      if (record.kind !== 'invocation' && record.kind !== 'keeper-stop') return;
      const { skill, trigg } = record.invoked;
      const box =
        record.kind === 'invocation' ? record.report?.around.box : record.box;
      if (box)
        boxes.get(skill).looks.push({ observedAt: record.occurredAt, box });
      if (record.kind === 'keeper-stop') return;
      const one = tallies.get(asWhose({ ...input, record }));
      const part = one.parts.get({ skill, trigg });
      for (const totals of [one.totals, part.totals])
        setTotalsAdded({ totals, record });
    },
    addLook: ({ skill, look }) => {
      boxes.get(skill).looks.push(look);
    },
    get: () => ({
      ranked: tallies
        .all()
        .sort(asMoreFirst)
        .flatMap(({ whose, totals, parts }) => [
          {
            whose,
            totals: asTotals({ counted: totals }),
            parts: parts
              .all()
              .sort(asMoreFirst)
              .flatMap((part) => [
                { ...part, totals: asTotals({ counted: part.totals }) },
              ]),
          },
        ]),
      keptUp: boxes
        .all()
        .flatMap(({ skill, looks }) => [
          { skill, time: { cpu: asBoxCpuRise({ looks }).cpu } },
        ])
        .sort(
          (a, b) => toMilliseconds(b.time.cpu) - toMilliseconds(a.time.cpu),
        ),
    }),
  };
};

const genTotals = (): MechTotalsCounted => ({
  invocations: 0,
  refused: 0,
  unmeasured: 0,
  strikes: 0,
  depthMost: 0,
  ms: { cpu: 0, wall: 0, slowed: {} },
});

const asTotals = (input: { counted: MechTotalsCounted }): MechTotals => {
  const { ms, ...counts } = input.counted;
  const { 'iron.cpu.rate': cpu, 'iron.disk.rate': disk } = ms.slowed;
  return {
    ...counts,
    time: {
      cpu: asIsoDurationOfMs({ ms: ms.cpu }),
      wall: asIsoDurationOfMs({ ms: ms.wall }),
    },
    slowed: {
      byBudget: {
        ...(cpu && { 'iron.cpu.rate': asIsoDurationOfMs({ ms: cpu }) }),
        ...(disk && { 'iron.disk.rate': asIsoDurationOfMs({ ms: disk }) }),
      },
    },
  };
};

const asMoreFirst = (
  a: { totals: MechTotalsCounted },
  b: { totals: MechTotalsCounted },
): number =>
  b.totals.ms.cpu - a.totals.ms.cpu ||
  b.totals.invocations - a.totals.invocations;

const asWhose = (input: {
  by: MechStatisticsBy;
  keepers: MechKeeperFound[];
  record: MechInvocationRecord;
}): MechStatisticsWhose => {
  const { by, keepers, record } = input;
  const { skill, trigg } = record.invoked;
  if (by === 'skill') {
    const keeper = keepers.find((one) => one.skill === skill);
    return { by, skill, keeper: keeper ? { reason: keeper.reason } : null };
  }
  if (by === 'trigg') return { by, trigg };
  if (by === 'clone') return { by, clone: record.invoker.clone };
  const mech = asMechOfAddress({ address: skill });
  return { by, role: mech && { repo: mech.repo, role: mech.role } };
};

/** .note = deliberate mutation: these totals are one tally's alone */
const setTotalsAdded = (input: {
  totals: MechTotalsCounted;
  record: MechInvocationRecord;
}): void => {
  const { totals, record } = input;
  const { outcome, report } = record;
  totals.invocations++;
  if (record.strike) totals.strikes++;
  if (outcome.how === 'refused') totals.refused++;
  if (outcome.how !== 'refused' && !report?.used.time.cpu) totals.unmeasured++;
  if (!report) return;
  const { cpu, wall } = report.used.time;
  const depth = report.used.proc.depth.max;
  const { ms } = totals;
  if (cpu !== null) ms.cpu += toMilliseconds(cpu);
  if (wall !== null) ms.wall += toMilliseconds(wall);
  if (depth !== null)
    totals.depthMost = Math.max(
      totals.depthMost,
      asQuantCount({ quant: depth }),
    );
  for (const [key, span] of getAllMechRatesSlowed({
    by: report.slowed.byBudget,
  }))
    ms.slowed[key] = (ms.slowed[key] ?? 0) + toMilliseconds(span);
};
