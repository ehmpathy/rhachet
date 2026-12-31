import type { IsoDuration } from 'iso-time';

import type { MechBoxLook } from '@src/domain.objects/mech/MechBoxLook';
import {
  MECH_BUDGET_KEYS,
  MECH_BUDGET_KEYS_LISTED,
  type MechBudgetFrom,
  type MechBudgetKey,
} from '@src/domain.objects/mech/MechBudgetKey';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asRoleAddress } from '@src/domain.operations/mech/address/asRoleAddress';
import { asMechBudgetAmount } from '@src/domain.operations/mech/budget/asMechBudgetAmount';
import type { MechBudgetChosen } from '@src/domain.operations/mech/budget/getAllMechBudgetsChosen';
import type { IsoQuant } from '@src/infra/quant/IsoQuant';
import { asIsoDurationOfMs } from '@src/infra/time/asIsoDurationOfMs';

import { asBoxSlowedMs } from './asBoxSlowedMs';
import { asMechFigureOfAmount } from './asMechFigureOfAmount';
import type { MechCostTallied } from './genMechCostTally';
import { MECH_KEY_FIGURES } from './MECH_KEY_FIGURES';

type Figure = IsoDuration | IsoQuant;

/**
 * .what = one key of one skill on one trigg: its budget beside what was used of it
 */
export interface MechCostOfKey {
  key: MechBudgetKey;

  /** whose figure it is: of each invocation, or of the keeper's box they ran in */
  of: 'invocation' | 'box';

  /** null where none reaches it */
  budget: { value: Figure; from: MechBudgetFrom } | null;
  p95: Figure | null;
  max: { seen: Figure; neverPast: Figure | null } | null;

  /** what to do about it: a budget far above the most that was used, or one that was nearly met */
  mark:
    | { kind: 'far-above'; times: number }
    | { kind: 'near'; share: number }
    | null;

  /** the part of its most that is file cache, where that alone took it near: more ram would only fill again */
  cache: Figure | null;

  /** how long a rate slowed it, in all; null for a key that is no rate */
  slowed: IsoDuration | null;
}

export interface MechCostOfMech
  extends Pick<
    MechCostTallied,
    | 'skill'
    | 'trigg'
    | 'invocations'
    | 'refused'
    | 'unmeasured'
    | 'strikes'
    | 'leftIn'
  > {
  /** why it is a keeper; null where it is none */
  keeper: { reason: string } | null;
  left: { program: string; count: number }[];
  keys: MechCostOfKey[];
}

/**
 * .what = what each skill used on each trigg, beside the budget that binds it now
 * .why = a budget is moved toward a figure, never by a guess (usecase 17)
 *
 * .note = a rate has no mark: its figure is a mean, so a busy hour in a calm day would read as a budget to
 *   cut. how long it slowed them stands in its place (F330)
 */
export const asMechCostReport = (input: {
  tallied: MechCostTallied[];
  chosen: MechBudgetChosen[];
  keepers: { skill: string; reason: string }[];
}): MechCostOfMech[] =>
  Array.from(input.tallied, (tally) => {
    const { skill, trigg, looks } = tally;
    const limits =
      input.chosen.find((one) => isChosenFor({ one, tally }))?.limits ?? null;
    const keeper = input.keepers.find((one) => one.skill === skill);
    const keys = MECH_BUDGET_KEYS_LISTED.flatMap((key): MechCostOfKey[] => {
      const budget = limits?.[key] ?? null;
      const ofOwn = asKeyOfInvocations({ key, budget, tally });
      const ofBox =
        looks.length > 0 ? asKeyOfBox({ key, budget, looks }) : null;
      const figures = [ofOwn, ofBox].flatMap((one) => (one ? [one] : []));
      if (figures.length === 0)
        return budget
          ? [
              {
                key,
                of: 'invocation',
                budget,
                p95: null,
                max: null,
                mark: null,
                cache: null,
                slowed: null,
              },
            ]
          : [];

      // one mark for the key, by the higher of the two
      const top = figures.reduce((a, b) => (asMostOf(b) > asMostOf(a) ? b : a));
      return figures.flatMap((one) => [
        {
          ...one,
          ...(one === top
            ? asMarkOfKey({ one, tally })
            : { mark: null, cache: null }),
        },
      ]);
    });
    return {
      skill,
      trigg,
      invocations: tally.invocations,
      refused: tally.refused,
      unmeasured: tally.unmeasured,
      strikes: tally.strikes,
      leftIn: tally.leftIn,
      keeper: keeper ? { reason: keeper.reason } : null,
      left: Object.entries(tally.left)
        .flatMap(([program, count]) => [{ program, count }])
        .sort((a, b) => b.count - a.count),
      keys,
    };
  }).sort(
    (a, b) => a.skill.localeCompare(b.skill) || b.invocations - a.invocations,
  );

/**
 * .what = the first line of the flat file that fits an invocation, as a gate reads it
 */
const isChosenFor = (input: {
  one: MechBudgetChosen;
  tally: MechCostTallied;
}): boolean => {
  const { one, tally } = input;
  const mech = asMechOfAddress({ address: tally.skill });
  const isMech =
    one.mech === tally.skill ||
    one.mech === '*' ||
    (mech !== null && one.mech === `${asRoleAddress(mech)}/*`);
  return (
    isMech &&
    (one.trigg === '*' || one.trigg === tally.trigg) &&
    (one.invoke === '*' || one.invoke === tally.invoke)
  );
};

type KeyUnmarked = Omit<MechCostOfKey, 'mark' | 'cache'>;

const asKeyOfInvocations = (input: {
  key: MechBudgetKey;
  budget: MechCostOfKey['budget'];
  tally: MechCostTallied;
}): KeyUnmarked | null => {
  const { key, budget, tally } = input;
  const sorted = [...tally.amounts[key]].sort((a, b) => a - b);
  const most = sorted.at(-1);
  if (most === undefined) return null;
  const isRate = MECH_BUDGET_KEYS[key].answer === 'spread';
  const slowedMs =
    key === 'iron.cpu.rate' || key === 'iron.disk.rate'
      ? (tally.slowedMs[key] ?? 0)
      : 0;
  return {
    key,
    of: 'invocation',
    budget,
    p95: asMechFigureOfAmount({ key, amount: asP95({ sorted }) }),
    max: {
      seen: asMechFigureOfAmount({ key, amount: most }),
      neverPast: null,
    },
    slowed: isRate ? asIsoDurationOfMs({ ms: slowedMs }) : null,
  };
};

const asKeyOfBox = (input: {
  key: MechBudgetKey;
  budget: MechCostOfKey['budget'];
  looks: MechBoxLook[];
}): KeyUnmarked | null => {
  const { key, budget, looks } = input;
  const max = MECH_KEY_FIGURES[key].ofBox?.(looks) ?? null;
  if (!max) return null;

  // a p95 of a box is of what was in use at each look; a rate has one mean per node, so none
  const nows = looks
    .flatMap(({ box }) => {
      const now =
        key === 'iron.ram.size'
          ? box.iron.ram.size.now
          : key === 'proc.depth'
            ? box.proc.depth.now
            : null;
      return now === null ? [] : [asMechBudgetAmount({ value: now })];
    })
    .sort((a, b) => a - b);
  return {
    key,
    of: 'box',
    budget,
    p95:
      nows.length > 0
        ? asMechFigureOfAmount({ key, amount: asP95({ sorted: nows }) })
        : null,
    max,
    slowed:
      key === 'iron.cpu.rate'
        ? asIsoDurationOfMs({ ms: asBoxSlowedMs({ looks }) })
        : null,
  };
};

/** the nearest rank: of 20, the 19th */
const asP95 = (input: { sorted: number[] }): number =>
  input.sorted[Math.ceil(input.sorted.length * 0.95) - 1] ?? 0;

const asMostOf = (one: KeyUnmarked): number =>
  one.max
    ? asMechBudgetAmount({ value: one.max.neverPast ?? one.max.seen })
    : 0;

const FAR_TIMES = 2;
const NEAR_SHARE = 0.8;

const asMarkOfKey = (input: {
  one: KeyUnmarked;
  tally: MechCostTallied;
}): Pick<MechCostOfKey, 'mark' | 'cache'> => {
  const { one, tally } = input;
  const { key, budget, max } = one;
  const none = { mark: null, cache: null };
  if (!budget || !max || MECH_BUDGET_KEYS[key].answer === 'spread') return none;
  const allowed = asMechBudgetAmount({ value: budget.value });
  const most = asMostOf(one);
  const seen = asMechBudgetAmount({ value: max.seen });
  if (seen >= allowed * NEAR_SHARE) {
    const cache = asCacheOfMost({ one, tally });
    if (cache > 0 && seen - cache < allowed * NEAR_SHARE)
      return {
        mark: null,
        cache: asMechFigureOfAmount({ key, amount: cache }),
      };
    return {
      mark: { kind: 'near', share: allowed > 0 ? seen / allowed : 1 },
      cache: null,
    };
  }
  if (most > 0 && allowed >= most * FAR_TIMES)
    return { mark: { kind: 'far-above', times: allowed / most }, cache: null };
  return none;
};

/** the file cache in the most ram there was; 0 for every other key */
const asCacheOfMost = (input: {
  one: KeyUnmarked;
  tally: MechCostTallied;
}): number => {
  const { one, tally } = input;
  if (one.key !== 'iron.ram.size') return 0;
  if (one.of === 'invocation') return tally.cacheAtMost?.cache ?? 0;
  const fullest = tally.looks.reduce<{ now: number; cache: number }>(
    (most, { box }) => {
      const { now, cache } = box.iron.ram.size;
      const amount = now === null ? 0 : asMechBudgetAmount({ value: now });
      return amount > most.now
        ? {
            now: amount,
            cache: cache === null ? 0 : asMechBudgetAmount({ value: cache }),
          }
        : most;
    },
    { now: 0, cache: 0 },
  );
  return fullest.cache;
};
