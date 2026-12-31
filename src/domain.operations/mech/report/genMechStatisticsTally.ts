import { toMilliseconds } from 'iso-time';

import type { MechBoxLook } from '@src/domain.objects/mech/MechBoxLook';
import type { MechRateKey } from '@src/domain.objects/mech/MechBudgetKey';
import type { MechInvocationRecord } from '@src/domain.objects/mech/MechInvocationRecord';
import type { MechLedgerRecord } from '@src/domain.objects/mech/MechLedgerRecord';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asQuantCount } from '@src/infra/quant/asQuantCount';
import { genLookupMade } from '@src/utils/genLookupMade';

import { asBoxCpuRise } from './asBoxCpuRise';
import { getAllMechRatesSlowed } from './getAllMechRatesSlowed';

/**
 * .what = whom a report ranks: the skills, the triggs, the clones, or the roles
 */
export const MECH_STATISTICS_BY = ['skill', 'trigg', 'clone', 'role'] as const;
export type MechStatisticsBy = (typeof MECH_STATISTICS_BY)[number];

/**
 * .what = what some invocations add up to, in bare numbers
 */
export interface MechTotals {
  invocations: number;
  refused: number;
  unmeasured: number;
  strikes: number;
  cpuMs: number;
  wallMs: number;
  depthMost: number;
  slowedMs: Partial<Record<MechRateKey, number>>;
}

/**
 * .what = one of whom a report ranks, with each skill on each trigg it is made of
 */
export interface MechStatisticsOf {
  /** a skill's address, a trigg's, a clone's serial, or `<repo>/<role>`; null for no clone: a person */
  whose: string | null;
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
}): {
  add: (record: MechLedgerRecord) => void;
  get: () => {
    ranked: MechStatisticsOf[];
    keptUp: { skill: string; cpuMs: number }[];
  };
} => {
  const tallies = genLookupMade({
    make: (name) => ({
      whose: name === NO_ONE ? null : name,
      totals: genTotals(),
      parts: genLookupMade({
        make: (part) => {
          const [skill = '', trigg = ''] = part.split(' ');
          return { skill, trigg, totals: genTotals() };
        },
      }),
    }),
  });
  const boxes = genLookupMade({
    make: (skill): { skill: string; looks: MechBoxLook[] } => ({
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
      const one = tallies.get(asWhose({ by: input.by, record }));
      const part = one.parts.get(`${skill} ${trigg}`);
      for (const totals of [one.totals, part.totals])
        setTotalsAdded({ totals, record });
    },
    get: () => ({
      ranked: tallies
        .all()
        .flatMap(({ whose, totals, parts }) => [
          { whose, totals, parts: parts.all().sort(asMoreFirst) },
        ])
        .sort(asMoreFirst),
      keptUp: boxes
        .all()
        .flatMap(({ skill, looks }) => [
          { skill, cpuMs: asBoxCpuRise({ looks }).cpuMs },
        ])
        .sort((a, b) => b.cpuMs - a.cpuMs),
    }),
  };
};

/** the name of whoever has none: a person, with no clone */
const NO_ONE = '-';

const genTotals = (): MechTotals => ({
  invocations: 0,
  refused: 0,
  unmeasured: 0,
  strikes: 0,
  cpuMs: 0,
  wallMs: 0,
  depthMost: 0,
  slowedMs: {},
});

const asMoreFirst = (
  a: { totals: MechTotals },
  b: { totals: MechTotals },
): number =>
  b.totals.cpuMs - a.totals.cpuMs ||
  b.totals.invocations - a.totals.invocations;

const asWhose = (input: {
  by: MechStatisticsBy;
  record: MechInvocationRecord;
}): string => {
  const { by, record } = input;
  if (by === 'skill') return record.invoked.skill;
  if (by === 'trigg') return record.invoked.trigg;
  if (by === 'clone') return record.invoker.clone ?? NO_ONE;
  const mech = asMechOfAddress({ address: record.invoked.skill });
  return mech ? `${mech.repo}/${mech.role}` : record.invoked.skill;
};

/** .note = deliberate mutation: these totals are one tally's alone */
const setTotalsAdded = (input: {
  totals: MechTotals;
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
  if (cpu !== null) totals.cpuMs += toMilliseconds(cpu);
  if (wall !== null) totals.wallMs += toMilliseconds(wall);
  if (depth !== null)
    totals.depthMost = Math.max(
      totals.depthMost,
      asQuantCount({ quant: depth }),
    );
  for (const [key, span] of getAllMechRatesSlowed({
    by: report.slowed.byBudget,
  }))
    totals.slowedMs[key] = (totals.slowedMs[key] ?? 0) + toMilliseconds(span);
};
