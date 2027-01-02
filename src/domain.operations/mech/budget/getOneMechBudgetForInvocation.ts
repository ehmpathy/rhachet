import type { MechBudget } from '@src/domain.objects/mech/MechBudget';
import {
  MECH_BUDGET_KEYS,
  type MechBudgetFrom,
  type MechBudgetKey,
  type MechBudgetValues,
} from '@src/domain.objects/mech/MechBudgetKey';
import type { MechBudgetLayers } from '@src/domain.objects/mech/MechBudgetLayers';
import type { MechLimit } from '@src/domain.objects/mech/MechLimit';

import { asMechBudgetAmount } from './asMechBudgetAmount';
import { asMechBudgetValues } from './asMechBudgetValues';

/**
 * .what = the limits of one invocation, each with the layer it came from; null for a key with none
 */
export type MechBudgetLimits = {
  [K in MechBudgetKey]: MechLimit<K> | null;
};

/**
 * .what = the budget of one invocation
 * .why = per key: the first value set wins, then the lowest maximum limits it. where none is set, that
 *   maximum is the value, for a key that any layer may give
 *
 * .note = a disk key is the skill's to give, by its own budget or its trigg's. it fences the skill in
 *   its dir, so no default and no maximum may say it of a skill whose author never did
 */
export const getOneMechBudgetForInvocation = (input: {
  /**
   * .what = what its trigg says of itself; null for a direct call
   */
  trigg: MechBudget | null;
  skill: MechBudget | null;
  role: MechBudgetLayers | null;
  repo: MechBudgetLayers | null;

  /**
   * .what = the repo's limit on whatever runs at that trigg's address; null where it has none
   */
  limit: MechBudget | null;
}): MechBudgetLimits => {
  const { role, repo } = input;
  const asLayer = (
    from: MechBudgetFrom,
    budget: MechBudget | null | undefined,
  ): Layer => ({
    from,
    values: asMechBudgetValues({ budget: budget ?? null }),
  });
  const own = [asLayer('trigg', input.trigg), asLayer('skill', input.skill)];
  const defaults = [
    asLayer('role.per.default', role?.per.default),
    asLayer('repo.per.default', repo?.per.default),
  ];
  const maximums = [
    asLayer('role.per.maximum', role?.per.maximum),
    asLayer('repo.per.maximum', repo?.per.maximum),
    asLayer('repo.trigg', input.limit),
  ];

  // one key: what gives it a value, then what limits that
  const asLimit = <TKey extends MechBudgetKey>(
    key: TKey,
  ): MechLimit<TKey> | null => {
    const isAnyLayers = MECH_BUDGET_KEYS[key].givenBy === 'any-layer';
    const [given] = getAllLimitsOfKey({
      key,
      layers: isAnyLayers ? [...own, ...defaults] : own,
    });
    const limits = getAllLimitsOfKey({ key, layers: maximums });
    const [limit] = limits.sort((a, b) => asAmount(a) - asAmount(b));
    if (!given) return isAnyLayers ? (limit ?? null) : null;
    return limit && asAmount(limit) < asAmount(given) ? limit : given;
  };
  return {
    'time.wall': asLimit('time.wall'),
    'time.cpu': asLimit('time.cpu'),
    'iron.cpu.rate': asLimit('iron.cpu.rate'),
    'iron.ram.size': asLimit('iron.ram.size'),
    'iron.disk.size': asLimit('iron.disk.size'),
    'iron.disk.rate': asLimit('iron.disk.rate'),
    'proc.width': asLimit('proc.width'),
    'proc.depth': asLimit('proc.depth'),
  };
};

interface Layer {
  from: MechBudgetFrom;
  values: MechBudgetValues;
}

/**
 * .what = the value of one key in each layer that has one, in the order of the layers
 */
const getAllLimitsOfKey = <TKey extends MechBudgetKey>(input: {
  key: TKey;
  layers: Layer[];
}): MechLimit<TKey>[] =>
  input.layers.flatMap(({ from, values }) => {
    const value: MechBudgetValues[TKey] = values[input.key];
    return value === undefined ? [] : [{ from, value }];
  });

const asAmount = (limit: {
  value: Parameters<typeof asMechBudgetAmount>[0]['value'];
}): number => asMechBudgetAmount({ value: limit.value });
