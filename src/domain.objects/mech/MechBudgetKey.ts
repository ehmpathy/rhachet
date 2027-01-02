import type { IsoDuration } from 'iso-time';

import type { IsoQuant, IsoQuantFamily } from '@src/infra/quant/IsoQuant';

/**
 * .what = every budget key, with what it measures and how it answers
 * .why = declared once; the parser, the chooser, the gate's args, the reports, and the messages
 *   all read it
 *
 * .note = `least` is the least value it takes. only a disk size may be zero: a skill that writes
 *   naught. a zero of any other key would stop each invocation before its first line
 * .note = `answer` is what a breach meets: `strike` ends the invocation, `spread` slows it
 * .note = `sums` is what a `budget.sum` of it totals: `node`, all that is in the sum's node; `dirs`,
 *   the dirs of the skills that have the key; `none`, it is no sum
 * .note = `binds` is what its value binds where the invocation goes into a keeper's box: that one
 *   invocation, or the box
 * .note = `givenBy` is who may give an invocation a value for it: any layer, a default or a maximum
 *   among them; or the skill alone, by its own budget or its trigg's. every other layer then only
 *   lowers what is there
 */
export const MECH_BUDGET_KEYS = {
  'time.wall': {
    unit: 'duration',
    least: 'above-zero',
    answer: 'strike',
    sums: 'none',
    binds: 'invocation',
    givenBy: 'any-layer',
  },
  'time.cpu': {
    unit: 'duration',
    least: 'above-zero',
    answer: 'strike',
    sums: 'none',
    binds: 'invocation',
    givenBy: 'any-layer',
  },
  'iron.cpu.rate': {
    unit: 'CORE',
    least: 'above-zero',
    answer: 'spread',
    sums: 'node',
    binds: 'box',
    givenBy: 'any-layer',
  },
  'iron.ram.size': {
    unit: 'B',
    least: 'above-zero',
    answer: 'strike',
    sums: 'node',
    binds: 'box',
    givenBy: 'any-layer',
  },
  'iron.disk.size': {
    unit: 'B',
    least: 'zero',
    answer: 'strike',
    sums: 'dirs',
    binds: 'invocation',
    givenBy: 'skill-alone',
  },
  'iron.disk.rate': {
    unit: 'B/s',
    least: 'above-zero',
    answer: 'spread',
    sums: 'dirs',
    binds: 'invocation',
    givenBy: 'skill-alone',
  },
  'proc.width': {
    unit: 'TASK',
    least: 'above-zero',
    answer: 'strike',
    sums: 'node',
    binds: 'invocation',
    givenBy: 'any-layer',
  },
  'proc.depth': {
    unit: 'TASK',
    least: 'above-zero',
    answer: 'strike',
    sums: 'none',
    binds: 'box',
    givenBy: 'any-layer',
  },
} as const satisfies Record<
  string,
  {
    unit: IsoQuantFamily | 'duration';
    least: 'zero' | 'above-zero';
    answer: 'strike' | 'spread';
    sums: 'node' | 'dirs' | 'none';
    binds: 'invocation' | 'box';
    givenBy: 'any-layer' | 'skill-alone';
  }
>;

/**
 * .what = one key of a budget, by its path in it
 */
export type MechBudgetKey = keyof typeof MECH_BUDGET_KEYS;

/**
 * .what = each key, in the one order that every list and file of them has
 */
export const MECH_BUDGET_KEYS_LISTED: MechBudgetKey[] = Object.keys(
  MECH_BUDGET_KEYS,
).filter((key): key is MechBudgetKey => key in MECH_BUDGET_KEYS);

/**
 * .what = the keys whose value is an amount with a unit; the rest are durations
 */
export type MechBudgetQuantKey = {
  [K in MechBudgetKey]: (typeof MECH_BUDGET_KEYS)[K]['unit'] extends IsoQuantFamily
    ? K
    : never;
}[MechBudgetKey];

/**
 * .what = the one type a figure of a key has, by that key's unit
 */
export type MechFigureOf<K extends MechBudgetKey> =
  (typeof MECH_BUDGET_KEYS)[K]['unit'] extends infer TUnit
    ? TUnit extends IsoQuantFamily
      ? IsoQuant<TUnit>
      : IsoDuration
    : never;

/**
 * .what = a value per key, each key of one budget side by side
 * .why = a comparison, a merge, and a print each go key by key; the groups are for its author
 */
export type MechBudgetValues = {
  [K in MechBudgetKey]?: MechFigureOf<K>;
};

/**
 * .what = the keys that slow an invocation and never end it
 */
export type MechRateKey = {
  [K in MechBudgetKey]: (typeof MECH_BUDGET_KEYS)[K]['answer'] extends 'spread'
    ? K
    : never;
}[MechBudgetKey];

/**
 * .what = the keys a `budget.sum` may have
 * .why = each has a figure of its sum, or the reports won't compile
 */
export type MechSumKey = {
  [K in MechBudgetKey]: (typeof MECH_BUDGET_KEYS)[K]['sums'] extends 'none'
    ? never
    : K;
}[MechBudgetKey];

/**
 * .what = the keys that a keeper's box may break, its invocation over or not
 * .why = each needs a trace that outlives whoever saw it, so a key with none won't compile
 */
export type MechBoxBreachKey = {
  [K in MechBudgetKey]: (typeof MECH_BUDGET_KEYS)[K] extends {
    answer: 'strike';
    binds: 'box';
  }
    ? K
    : never;
}[MechBudgetKey];

/**
 * .what = the layer a value came from, by its path in the file it was written in
 *
 * .note = `repo.trigg` is the repo's limit of the trigg the invocation is on
 */
export type MechBudgetFrom = (typeof MECH_BUDGET_FROMS)[number];
export const MECH_BUDGET_FROMS = [
  'trigg',
  'skill',
  'role.per.default',
  'repo.per.default',
  'role.per.maximum',
  'repo.per.maximum',
  'repo.trigg',
] as const;
