import type { MechBudget } from '@src/domain.objects/mech/MechBudget';
import type { MechBudgetLayers } from '@src/domain.objects/mech/MechBudgetLayers';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { RoleMechManifest } from '@src/domain.objects/mech/RoleMechManifest';
import type { Role } from '@src/domain.objects/Role';
import type { RoleRegistry } from '@src/domain.objects/RoleRegistry';
import type { RoleReleaseFault } from '@src/domain.objects/RoleReleaseFault';
import type { RoleSkillFound } from '@src/domain.objects/RoleSkill';
import { ROLE_TRIGG_KINDS } from '@src/domain.objects/RoleTrigg';
import { asMechDiskLimitFaults } from '@src/domain.operations/mech/budget/asMechDiskLimitFaults';
import { asRoleMechManifestCoherent } from '@src/domain.operations/mech/budget/asRoleMechManifestCoherent';
import { getAllMechBudgetsChosen } from '@src/domain.operations/mech/budget/getAllMechBudgetsChosen';
import { getAllMechDiskKeysUsed } from '@src/domain.operations/mech/budget/getAllMechDiskKeysUsed';
import { getOneMechBudgetForInvocation } from '@src/domain.operations/mech/budget/getOneMechBudgetForInvocation';
import { asPlaceOfMechTrigg } from '@src/domain.operations/mech/manifest/asPlaceOfMechTrigg';
import { asRoleMechManifestOfYaml } from '@src/domain.operations/mech/manifest/asRoleMechManifestOfYaml';
import {
  asRoleMechsOfManifest,
  type RoleMechs,
} from '@src/domain.operations/mech/manifest/asRoleMechsOfManifest';
import { asYamlOfRoleMechManifest } from '@src/domain.operations/mech/manifest/asYamlOfRoleMechManifest';
import { getOneMechFileByHand } from '@src/domain.operations/mech/manifest/getOneMechFileByHand';
import { getOneSkillOfInvoke } from '@src/domain.operations/mech/manifest/getOneSkillOfInvoke';
import { isFileExecutable } from '@src/infra/filesystem/isFileExecutable';
import { getAllNamesWithinEditDistance } from '@src/utils/getAllNamesWithinEditDistance';

import { getAllSkillsOfRegistry } from './getAllSkillsOfRegistry';

/**
 * .what = every fault of every role's mechs: each that an init would name and go past, and each skill or
 *   trigg that no budget reaches
 * .why = a repo that uses the package can fix none of them, so they are its author's to meet, and before
 *   a release
 *
 * .note = the text that a repo would read is what is judged, by the parser that would read it there, so
 *   this build and that init can't disagree
 * .note = a trigg that calls a skill of another package, by `--repo`, is not looked for here
 */
export const findRolesWithMechManifestFaults = (input: {
  registry: RoleRegistry;
}): RoleReleaseFault[] => {
  const { registry } = input;
  const skills = getAllSkillsOfRegistry({ registry });

  // each role's own words, as a repo would read them
  const reads = Array.from(registry.roles, (role) => ({
    role,
    ...asRoleMechManifestOfYaml({
      text: asYamlOfRoleMechManifest({
        manifest: role.mech ?? {},

        // the rhachet that writes it is the one that reads it, so no fault is ever of a later one
        rhachet: null,
      }),
      file: 'mech.yml',
      owner: 'here',
      by: 'role',
    }),
  }));

  // which skills are keepers, in any role of the package
  const isOfKeeper = (invoke: string): boolean => {
    const { skill } = getOneSkillOfInvoke({ invoke, skills });
    return reads.some(
      ({ role, manifest }) =>
        role.slug === skill?.role && !!manifest.skills?.[skill.slug]?.keeper,
    );
  };

  // what each role has, with no value that can't be kept
  const roles = Array.from(reads, ({ role, manifest, places, faults }) => {
    const coherent = asRoleMechManifestCoherent({
      manifest,
      places,
      callsOfKeepers: getAllInvokesOf({ manifest })
        .filter(isOfKeeper)
        .flatMap((invoke) => [{ invoke, saidBy: 'here' }]),
    });
    return {
      role,
      places,
      faults: [...faults, ...coherent.faults],
      mechs: asRoleMechsOfManifest({
        repo: registry.slug,
        role: role.slug,
        manifest: coherent.manifest,
        skills,
      }),
    };
  });
  const used = getAllMechDiskKeysUsed({
    chosen: getAllMechBudgetsChosen({
      roles: Array.from(roles, ({ role, mechs }) => ({
        ref: { repo: registry.slug, role: role.slug },
        status: 'read',
        mechs,
      })),
      skills,
      repo: asRoleMechsOfManifest({
        repo: registry.slug,
        role: '',
        manifest: null,
        skills: [],
      }).budget,
      limits: [],
    }),
  });

  return roles.flatMap((one) => {
    const { role, mechs } = one;
    const faults = [
      ...one.faults,
      ...asMechDiskLimitFaults({
        files: [
          {
            ref: { repo: registry.slug, role: role.slug },
            places: one.places,
          },
        ],
        used,

        // a package has no mod of its own, so none took a key out
        unkept: [],
      }),
    ];
    const lacks: Lack[] = [
      ...getAllLacksByHand({ role }),
      ...faults.flatMap(({ place, what }) => [
        { place: place ? `mech.${place}` : 'mech', what },
      ]),
      ...getAllLacksOfNames({ mechs }),
      ...getAllLacksOfTriggs({ mechs, skills, repo: registry.slug }),
      ...getAllLacksOfBudget({ mechs, faults }),
    ];
    return Array.from(lacks, (lack) => ({ role: role.slug, ...lack }));
  });
};

/**
 * .what = a fault of the role at hand
 */
type Lack = Omit<RoleReleaseFault, 'role'>;

/**
 * .what = the call of each trigg that a manifest has
 */
const getAllInvokesOf = (input: { manifest: RoleMechManifest }): string[] =>
  ROLE_TRIGG_KINDS.flatMap((kind) =>
    (input.manifest.triggs?.[kind] ?? []).flatMap(({ invoke }) => [invoke]),
  );

/**
 * .what = a `mech.yml` that a person wrote, where the build is what ships
 */
const getAllLacksByHand = (input: { role: Role }): Lack[] =>
  getOneMechFileByHand(input)
    ? [
        {
          place: 'mech.yml',
          what: 'it was written by hand, and the build is what ships. move what it says into `mech` of the build, then delete the file',
        },
      ]
    : [];

/**
 * .what = each name under `skills` that no file of the role has
 */
const getAllLacksOfNames = (input: { mechs: RoleMechs }): Lack[] => {
  const { mechs } = input;
  return mechs.namesUnfound.flatMap((name) => {
    if (name.includes('://')) return [];
    const [near] = getAllNamesWithinEditDistance({
      names: mechs.skills.flatMap(({ slug }) => [slug]),
      nameTyped: name,
    });
    return [
      {
        place: `mech.skills.${name}`,
        what: `the role has no skill '${name}'. ${near ? `did you mean '${near}'?` : 'write the name of its file, less the `.sh`'}`,
      },
    ];
  });
};

/**
 * .what = each trigg whose skill no role of the package has, and each of another package's that has no
 *   limit from here
 */
const getAllLacksOfTriggs = (input: {
  mechs: RoleMechs;
  skills: RoleSkillFound[];
  repo: string;
}): Lack[] => {
  const { mechs, skills } = input;
  return mechs.triggs.flatMap((trigg): Lack[] => {
    const { kind, source, invoke } = trigg;
    const place = `mech.${asPlaceOfMechTrigg({ kind, source, invoke })}`;
    const found = getOneSkillOfInvoke({ invoke, skills });
    if (found.lack === null) return [];

    // a skill of another package: no one here can say whether it is there, and its budget may be none
    const repo = found.call?.repo ?? null;
    if (repo !== null && repo !== input.repo)
      return isReached({ trigg: trigg.budget, skill: null, role: mechs.budget })
        ? []
        : [
            {
              place,
              what: `no budget of this role reaches it, and \`${repo}\` may give its skill none. write a \`budget\` at it, as \`{ time: { wall: 'PT2M' } }\``,
            },
          ];
    const isOnePackagesOff = !skills.some(
      ({ slug }) => slug === found.call?.skill,
    );
    return [
      {
        place,
        what: `${found.lack}${isOnePackagesOff ? '. if it is of another package, say which, by `--repo`' : ''}`,
      },
    ];
  });
};

/**
 * .what = the skills of a role that no budget reaches, as one fault, since one `per.default` cures all
 *
 * .note = where a budget was written and is at fault, that fault is the one to fix, so no second is told
 */
const getAllLacksOfBudget = (input: {
  mechs: RoleMechs;
  faults: MechManifestFault[];
}): Lack[] => {
  const { mechs, faults } = input;
  if (faults.some(({ place }) => /^(budget\b|$)/.test(place))) return [];
  const names = mechs.skills.flatMap(({ slug, path, budget }) => {
    if (!isFileExecutable({ path })) return [];
    if (faults.some(({ place }) => place.startsWith(`skills.${slug}.`)))
      return [];
    return isReached({ trigg: null, skill: budget, role: mechs.budget })
      ? []
      : [`\`${slug}\``];
  });
  if (names.length === 0) return [];
  return [
    {
      place: 'mech.budget',
      what: `no budget reaches ${names.length === 1 ? 'the skill' : `${names.length} skills`} ${names.join(', ')}. write one for each skill of the role, as \`budget: { per: { default: { time: { wall: 'PT2M' } } } }\`, or one for one, at \`mech.skills.<name>.budget\``,
    },
  ];
};

/**
 * .what = whether an invocation has any limit from the role's own words
 */
const isReached = (input: {
  trigg: MechBudget | null;
  skill: MechBudget | null;
  role: MechBudgetLayers;
}): boolean =>
  Object.values(
    getOneMechBudgetForInvocation({ ...input, repo: null, limit: null }),
  ).some((limit) => limit !== null);
