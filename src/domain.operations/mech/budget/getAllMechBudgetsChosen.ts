import type { MechBudget } from '@src/domain.objects/mech/MechBudget';
import type { MechBudgetLayers } from '@src/domain.objects/mech/MechBudgetLayers';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import type { RoleSkillFound } from '@src/domain.objects/RoleSkill';
import { asRoleAddress } from '@src/domain.operations/mech/address/asRoleAddress';
import { asSkillAddress } from '@src/domain.operations/mech/address/asSkillAddress';
import { asTriggOfSource } from '@src/domain.operations/mech/address/asTriggOfSource';
import type { RoleMechs } from '@src/domain.operations/mech/manifest/asRoleMechsOfManifest';
import { getOneSkillOfInvoke } from '@src/domain.operations/mech/manifest/getOneSkillOfInvoke';

import { asMechBudgetValues } from './asMechBudgetValues';
import { getAllMechsOfRole } from './getAllMechsOfRole';
import {
  getOneMechBudgetForInvocation,
  type MechBudgetLimits,
} from './getOneMechBudgetForInvocation';

/**
 * .what = what each role has of mechs, by the role
 *
 * .note = `unread`: a fault hides part of it, or all, and what is here of that part is as it last was
 */
export interface RoleMechsOfRef {
  ref: RoleLinkRef;
  status: 'read' | 'unread' | 'none';
  mechs: RoleMechs;
}

/**
 * .what = the limits of one kind of invocation: who it is of, on which trigg, and by whose call
 *
 * .note = `mech` is an address, or `<role>/*` for a role's other skills, or `*` for any other
 * .note = `trigg`, `invoke`, and `role` are `*` where the limits are for whichever there is
 */
export interface MechBudgetChosen {
  mech: string;
  trigg: string;
  invoke: string;
  role: string;
  limits: MechBudgetLimits;
}

/**
 * .what = the limits of every invocation there may be, the narrowest first, so that the first that fits
 *   is the one that binds
 * .why = a budget has up to seven layers, and a start may cost a millisecond. so each choice is made
 *   here, once, and the gate compares no two numbers (F296)
 *
 * .note = an address that the repo limits has its own limits ahead of the ones for any
 * .note = each trigg a role declares has its own, whether or not it has a budget, so an invocation is told by who made it
 *   (F158)
 */
export const getAllMechBudgetsChosen = (input: {
  roles: RoleMechsOfRef[];
  skills: RoleSkillFound[];
  repo: MechBudgetLayers;
  limits: { trigg: string; budget: MechBudget }[];
}): MechBudgetChosen[] => {
  const { roles, repo, limits } = input;
  const limitOf = (trigg: string): MechBudget | null =>
    limits.find((limit) => limit.trigg === trigg)?.budget ?? null;

  // each trigg, by the skill its call leads to
  const ofTriggs = roles.flatMap(({ ref, mechs }) =>
    mechs.triggs.flatMap((trigg): MechBudgetChosen[] => {
      const { invoke, budget } = trigg;
      const { skill } = getOneSkillOfInvoke({ invoke, skills: input.skills });
      const address = asTriggOfSource(trigg).trigg?.address;
      if (!skill || !address) return [];
      const owner = roles.find(
        (one) => one.ref.repo === skill.repo && one.ref.role === skill.role,
      );
      const skillBudget = owner?.mechs.skills.find(
        (one) => one.slug === skill.slug,
      )?.budget;
      return [
        {
          mech: asSkillAddress({ ...skill, skill: skill.slug }),
          trigg: address,
          invoke,
          role: asRoleAddress(ref),
          limits: getOneMechBudgetForInvocation({
            trigg: budget,
            skill: skillBudget ?? null,
            role: owner?.mechs.budget ?? null,
            repo,
            limit: limitOf(address),
          }),
        },
      ];
    }),
  );

  // whoever's call: at each limited address, then at any
  const asOnAnyTrigg = (one: {
    mech: string;
    skill: MechBudget | null;
    role: MechBudgetLayers | null;
  }): MechBudgetChosen[] =>
    Array.from([...limits, { trigg: '*', budget: null }], (limit) => ({
      mech: one.mech,
      trigg: limit.trigg,
      invoke: '*',
      role: '*',
      limits: getOneMechBudgetForInvocation({
        trigg: null,
        skill: one.skill,
        role: one.role,
        repo,
        limit: limit.budget,
      }),
    }));
  const ofSkills = roles.flatMap(({ mechs }) =>
    getAllMechsOfRole({ mechs }).flatMap(({ address, budget }) =>
      budget
        ? asOnAnyTrigg({ mech: address, skill: budget, role: mechs.budget })
        : [],
    ),
  );
  const ofRoles = roles.flatMap(({ ref, mechs }) =>
    hasPer(mechs.budget)
      ? asOnAnyTrigg({
          mech: `${asRoleAddress(ref)}/*`,
          skill: null,
          role: mechs.budget,
        })
      : [],
  );

  // any other, where the repo says aught
  const ofRepo = asOnAnyTrigg({ mech: '*', skill: null, role: null }).filter(
    (one) => one.trigg !== '*' || hasPer(repo),
  );
  return [...ofTriggs, ...ofSkills, ...ofRoles, ...ofRepo];
};

/**
 * .what = whether a role or a repo says aught of each invocation, a sum aside
 */
const hasPer = (budget: MechBudgetLayers): boolean =>
  [budget.per.default, budget.per.maximum].some((one) =>
    Object.values(asMechBudgetValues({ budget: one })).some(
      (value) => value !== undefined,
    ),
  );
