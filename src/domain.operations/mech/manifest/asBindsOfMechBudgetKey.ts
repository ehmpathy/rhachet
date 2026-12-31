import {
  MECH_BUDGET_KEYS,
  type MechBudgetKey,
  type MechBudgetValues,
} from '@src/domain.objects/mech/MechBudgetKey';

import type { MechBudgetLayersValues } from './asMechManifestBudgetLayersOfYamlNode';

/**
 * .what = what binds a key of a skill or an entry while the value written there can't be read
 * .why = a fault says what applies meanwhile, so its author knows whether it can wait
 *
 * .note = it goes by one file alone. what the repo's file adds is said as a may-be, since a role's
 *   parser never sees it
 */
export const asBindsOfMechBudgetKey = (input: {
  key: MechBudgetKey;

  /**
   * .what = the entry's own skill, where the value was the entry's
   */
  skill: { name: string; values: MechBudgetValues } | null;
  layers: MechBudgetLayersValues;
}): string => {
  const { key, skill, layers } = input;
  const ofSkill = skill?.values[key];
  if (skill && ofSkill)
    return `skills.${skill.name}.budget.${key} = '${asWords(ofSkill)}'`;

  // a key that a skill alone may give has no other layer
  if (MECH_BUDGET_KEYS[key].givenBy === 'skill-alone') return 'no limit of it';

  // the role's own layers, then the repo's
  const ofDefault = layers.default[key];
  if (ofDefault)
    return `budget.per.default.${key} = '${asWords(ofDefault)}' (the role's own)`;
  const ofMaximum = layers.maximum[key];
  if (ofMaximum)
    return `budget.per.maximum.${key} = '${asWords(ofMaximum)}' (the role's own), or the repo's default, where it has one`;
  return "the repo's own, where .agent/budget.mech.yml has one";
};

const asWords = (value: string | object): string =>
  typeof value === 'string' ? value : JSON.stringify(value);
