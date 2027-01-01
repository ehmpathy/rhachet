import type { IsoDuration } from 'iso-time';

import type { MechBoxLook } from '@src/domain.objects/mech/MechBoxLook';
import {
  MECH_BUDGET_KEYS,
  MECH_BUDGET_KEYS_LISTED,
  type MechBudgetKey,
  type MechRateKey,
} from '@src/domain.objects/mech/MechBudgetKey';
import type { MechInvocationRecord } from '@src/domain.objects/mech/MechInvocationRecord';
import type { MechLedgerRecord } from '@src/domain.objects/mech/MechLedgerRecord';
import { asMechBudgetAmount } from '@src/domain.operations/mech/budget/asMechBudgetAmount';
import { asIsoDurationAdded } from '@src/infra/time/asIsoDurationAdded';
import { genLookupMade } from '@src/utils/genLookupMade';

import type { MechBoxLookOf } from './getAllMechBoxLooks';
import { getAllMechRatesSlowed } from './getAllMechRatesSlowed';
import { MECH_KEY_FIGURES } from './MECH_KEY_FIGURES';

/**
 * .what = what the records of one skill on one trigg add up to, in bare numbers
 */
export interface MechCostTallied {
  skill: string;
  trigg: string;

  /** the call of the last trigg that invoked it; null for a direct call */
  invoke: string | null;
  invocations: number;

  /** of those, the ones that never began, and the ones with no figure of what they used */
  refused: number;
  unmeasured: number;
  strikes: number;

  /** each figure there was, per key, in no order: a p95 needs them all */
  amounts: Record<MechBudgetKey, number[]>;

  /** the file cache in the ram of the invocation that had the most of it */
  cacheAtMost: { ram: number; cache: number } | null;

  /** how long each rate slowed it, in all */
  slowed: Partial<Record<MechRateKey, IsoDuration>>;

  /** each program it left alive, and in how many invocations; `leftIn` counts an invocation once */
  left: Record<string, number>;
  leftIn: number;

  /** the looks at its keeper's box, on record and as the report is made */
  looks: MechBoxLook[];

  /** of those, the ones made just now: one per worktree whose box is there */
  looksNow: MechBoxLook[];
}

/**
 * .what = the records of a span, one at a time → what each skill used on each trigg
 * .why = a ledger may be a GiB, so no report ever has its records in ram: what a record says is added up,
 *   and the record let go
 *
 * .note = an invocation in a keeper's box has the box's own figure for each key that binds the box, never
 *   its own: a small client in there says naught of the server that the budget is for (F330)
 * .note = one with no figure is counted apart, never read as zero cost
 */
export const genMechCostTally = (): {
  add: (record: MechLedgerRecord) => void;
  addLook: (one: MechBoxLookOf) => void;
  get: () => MechCostTallied[];
} => {
  const tallies = genLookupMade({
    make: (of: { skill: string; trigg: string }): MechCostTallied => ({
      ...of,
      invoke: null,
      invocations: 0,
      refused: 0,
      unmeasured: 0,
      strikes: 0,
      amounts: {
        'time.wall': [],
        'time.cpu': [],
        'iron.cpu.rate': [],
        'iron.ram.size': [],
        'iron.disk.size': [],
        'iron.disk.rate': [],
        'proc.width': [],
        'proc.depth': [],
      },
      cacheAtMost: null,
      slowed: {},
      left: {},
      leftIn: 0,
      looks: [],
      looksNow: [],
    }),
  });
  return {
    add: (record) => {
      if (record.kind !== 'invocation' && record.kind !== 'keeper-stop') return;
      const { skill, trigg } = record.invoked;
      const tally = tallies.get({ skill, trigg });
      if (record.kind === 'invocation')
        return setInvocationAdded({ tally, record });
      if ('strike' in record) tally.strikes++;
      if (record.box)
        tally.looks.push({ observedAt: record.occurredAt, box: record.box });
    },
    addLook: ({ skill, trigg, look }) => {
      const tally = tallies.get({ skill, trigg });
      tally.looks.push(look);
      tally.looksNow.push(look);
    },
    get: () => tallies.all(),
  };
};

/** .note = deliberate mutation: a tally is its own maker's alone, till it is read */
const setInvocationAdded = (input: {
  tally: MechCostTallied;
  record: MechInvocationRecord;
}): void => {
  const { tally, record } = input;
  const { invoked, outcome, report } = record;
  tally.invocations++;
  if ('invoke' in invoked) tally.invoke = invoked.invoke;
  if (record.strike) tally.strikes++;
  if (outcome.how === 'refused') tally.refused++;
  if (outcome.how !== 'refused' && !report?.used.time.cpu) tally.unmeasured++;
  if (!report) return;

  // what it used, or what its box did
  const { box } = report.around;
  if (box) tally.looks.push({ observedAt: record.occurredAt, box });
  for (const key of MECH_BUDGET_KEYS_LISTED) {
    if (box && MECH_BUDGET_KEYS[key].binds === 'box') continue;
    const figure = MECH_KEY_FIGURES[key].ofInvocation(report);
    if (figure !== null)
      tally.amounts[key].push(asMechBudgetAmount({ value: figure }));
  }
  const { max, cache } = report.used.iron.ram.size;
  if (!box && max !== null) {
    const ram = asMechBudgetAmount({ value: max });
    if (ram >= (tally.cacheAtMost?.ram ?? 0))
      tally.cacheAtMost = {
        ram,
        cache: cache === null ? 0 : asMechBudgetAmount({ value: cache }),
      };
  }

  // what slowed it, and what it left
  for (const [key, span] of getAllMechRatesSlowed({
    by: report.slowed.byBudget,
  }))
    if (!box || MECH_BUDGET_KEYS[key].binds !== 'box')
      tally.slowed[key] = asIsoDurationAdded({
        of: tally.slowed[key] ?? 'PT0S',
        and: span,
      });
  const { left } = report.cleanup;
  if (left.length > 0) tally.leftIn++;
  for (const program of new Set(left))
    tally.left[program] = (tally.left[program] ?? 0) + 1;
};
