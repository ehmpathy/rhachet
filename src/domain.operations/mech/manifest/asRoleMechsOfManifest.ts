import type { MechBudget } from '@src/domain.objects/mech/MechBudget';
import { MechBudgetLayers } from '@src/domain.objects/mech/MechBudgetLayers';
import type { RoleMechManifest } from '@src/domain.objects/mech/RoleMechManifest';
import { RoleSkill, type RoleSkillFound } from '@src/domain.objects/RoleSkill';
import { RoleTrigg } from '@src/domain.objects/RoleTrigg';

import { asMechOfAddress } from '../address/asMechOfAddress';
import { asMechBudgetOfManifestBudget } from './asMechBudgetOfManifestBudget';

/**
 * .what = what a role has: each skill of its dir, each trigg, and its budgets
 */
export interface RoleMechs {
  skills: RoleSkill[];
  triggs: RoleTrigg[];
  budget: MechBudgetLayers;

  /**
   * .what = each hook that is a plain command and that the manifest names, by its address
   * .why = it has a budget as a skill has, and it is no skill
   */
  commands: {
    address: string;
    keeper: { reason: string } | null;
    budget: MechBudget | null;
  }[];

  /**
   * .what = each name under `skills:` with no file of that name in the role
   */
  namesUnfound: string[];
}

/**
 * .what = what an author wrote of a role's mechs, and the skills found in its dir → what the role has
 * .why = the one way from what was written to what exists, so no reader has to ask what a key that
 *   is not there means: it is null
 *
 * .note = a skill that no manifest names is there too, with no keeper and no budget
 * .note = `manifest` is null where the role has none, and has this repo's mod over it where there is one
 */
export const asRoleMechsOfManifest = (input: {
  repo: string;
  role: string;
  manifest: RoleMechManifest | null;
  skills: RoleSkillFound[];
}): RoleMechs => {
  const { repo, role } = input;
  const manifest = input.manifest ?? {};
  const named = Object.entries(manifest.skills ?? {});

  // by name, since a dir is read in whatever order its disk has
  const skillsOfRole = input.skills
    .filter((one) => one.repo === repo && one.role === role)
    .sort((a, b) => a.slug.localeCompare(b.slug));

  // each skill of its dir, with what is said of it
  const skills = Array.from(skillsOfRole, (found) => {
    const [, said] = named.find(([name]) => name === found.slug) ?? [];
    return new RoleSkill({
      repo,
      role,
      slug: found.slug,
      path: found.path,
      keeper: said?.keeper ?? null,
      budget: said?.budget
        ? asMechBudgetOfManifestBudget({ budget: said.budget })
        : null,
    });
  });

  // each plain command it names, and each name of naught
  const commands = named.flatMap(([address, said]) =>
    asMechOfAddress({ address })?.kind === 'shell'
      ? [
          {
            address,
            keeper: said.keeper ?? null,
            budget: said.budget
              ? asMechBudgetOfManifestBudget({ budget: said.budget })
              : null,
          },
        ]
      : [],
  );
  const namesKnown = [
    ...skills.flatMap((one) => [one.slug]),
    ...commands.flatMap((one) => [one.address]),
  ];

  // each trigg
  const { hook = [], cron = [], sock = [] } = manifest.triggs ?? {};
  const asBudget = (trigg: {
    budget?: Parameters<typeof asMechBudgetOfManifestBudget>[0]['budget'];
  }) =>
    trigg.budget
      ? asMechBudgetOfManifestBudget({ budget: trigg.budget })
      : null;
  const triggs: RoleTrigg[] = [
    ...Array.from(
      hook,
      (one) =>
        new RoleTrigg({
          repo,
          role,
          kind: 'hook',
          source: one.source,
          filter: one.filter,
          invoke: one.invoke,
          budget: asBudget(one),
        }),
    ),
    ...Array.from(
      cron,
      (one) =>
        new RoleTrigg({
          repo,
          role,
          kind: 'cron',
          source: one.source,
          filter: null,
          invoke: one.invoke,
          budget: asBudget(one),
        }),
    ),
    ...Array.from(
      sock,
      (one) =>
        new RoleTrigg({
          repo,
          role,
          kind: 'sock',
          source: one.source,
          filter: one.filter,
          invoke: one.invoke,
          budget: asBudget(one),
        }),
    ),
  ];

  return {
    skills,
    triggs,
    budget: new MechBudgetLayers({
      sum: asMechBudgetOfManifestBudget({ budget: manifest.budget?.sum ?? {} }),
      per: {
        default: asMechBudgetOfManifestBudget({
          budget: manifest.budget?.per?.default ?? {},
        }),
        maximum: asMechBudgetOfManifestBudget({
          budget: manifest.budget?.per?.maximum ?? {},
        }),
      },
    }),
    commands,
    namesUnfound: named.flatMap(([name]) =>
      namesKnown.includes(name) ? [] : [name],
    ),
  };
};
