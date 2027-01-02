import type { MechBudget } from '@src/domain.objects/mech/MechBudget';
import { asSkillAddress } from '@src/domain.operations/mech/address/asSkillAddress';
import type { RoleMechs } from '@src/domain.operations/mech/manifest/asRoleMechsOfManifest';

/**
 * .what = each skill of a role and each plain command it names, by address
 */
export const getAllMechsOfRole = (input: {
  mechs: RoleMechs;
}): {
  address: string;
  keeper: { reason: string } | null;
  budget: MechBudget | null;
}[] => [
  ...Array.from(input.mechs.skills, (skill) => ({
    address: asSkillAddress({ ...skill, skill: skill.slug }),
    keeper: skill.keeper,
    budget: skill.budget,
  })),
  ...input.mechs.commands,
];
