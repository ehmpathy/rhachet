import type { MechTriggDeclared } from '@src/domain.objects/mech/MechTriggDeclared';
import type { RoleSkillFound } from '@src/domain.objects/RoleSkill';
import { asSkillAddress } from '@src/domain.operations/mech/address/asSkillAddress';
import { asTriggOfSource } from '@src/domain.operations/mech/address/asTriggOfSource';
import type { RoleMechsOfRef } from '@src/domain.operations/mech/budget/getAllMechBudgetsChosen';
import { getOneSkillOfInvoke } from '@src/domain.operations/mech/manifest/getOneSkillOfInvoke';

/**
 * .what = what each role says of its mechs → its crons and socks, each with the skill that its call leads to
 * .why = a unit runs a skill, so a trigg whose call leads to none has no unit. its fault is told as it is read
 */
export const asMechTriggsDeclared = (input: {
  roles: RoleMechsOfRef[];
  skills: RoleSkillFound[];
}): MechTriggDeclared[] =>
  input.roles.flatMap(({ ref, mechs }) =>
    mechs.triggs.flatMap((one): MechTriggDeclared[] => {
      const { kind, source, invoke, filter } = one;
      if (kind === 'hook') return [];
      const { trigg, eventsMost } = asTriggOfSource({ kind, source });
      const { skill } = getOneSkillOfInvoke({ invoke, skills: input.skills });
      if (!trigg || !skill) return [];
      return [
        {
          trigg: trigg.address,
          kind,
          role: ref,
          skill: asSkillAddress({ ...skill, skill: skill.slug }),
          source,
          invoke,
          filter: filter?.what ?? null,
          eventsMost,
        },
      ];
    }),
  );
