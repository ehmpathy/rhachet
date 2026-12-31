import {
  MECH_BUDGET_KEYS,
  type MechBudgetKey,
  type MechBudgetValues,
} from '@src/domain.objects/mech/MechBudgetKey';
import { asMechBudgetValueQuoted } from '@src/domain.operations/mech/budget/asMechBudgetValueQuoted';

import type { MechBudgetLayersValues } from './asMechManifestBudgetLayersOfYamlNode';

/**
 * .what = what binds a key of a skill or a trigg while the value written there can't be read
 * .why = a fault says what applies meanwhile, so its author knows whether it can wait
 *
 * .note = it goes by one file alone. what the repo's file adds is said as a may-be, since a role's
 *   parser never sees it
 */
export const asBindsOfMechBudgetKey = (input: {
  key: MechBudgetKey;

  /**
   * .what = the trigg's own skill, where the value was the trigg's
   */
  skill: { name: string; values: MechBudgetValues } | null;
  layers: MechBudgetLayersValues;
}): string => {
  const { key, skill, layers } = input;
  const ofSkill = skill?.values[key];
  if (skill && ofSkill)
    return `skills.${skill.name}.budget.${key} = ${asMechBudgetValueQuoted({ value: ofSkill })}`;

  // a key that a skill alone may give has no other layer
  if (MECH_BUDGET_KEYS[key].givenBy === 'skill-alone') return 'no limit of it';

  // the role's own layers, then the repo's
  const ofDefault = layers.default[key];
  if (ofDefault)
    return `budget.per.default.${key} = ${asMechBudgetValueQuoted({ value: ofDefault })} (the role's own)`;
  const ofMaximum = layers.maximum[key];
  if (ofMaximum)
    return `budget.per.maximum.${key} = ${asMechBudgetValueQuoted({ value: ofMaximum })} (the role's own), or the repo's default, where it has one`;
  return "the repo's own, where .agent/budget.mech.yml has one";
};
