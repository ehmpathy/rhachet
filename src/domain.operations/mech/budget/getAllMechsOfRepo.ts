import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { MechBudgetKey } from '@src/domain.objects/mech/MechBudgetKey';
import type { MechBudgetLayers } from '@src/domain.objects/mech/MechBudgetLayers';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { MechManifestPlaces } from '@src/domain.objects/mech/MechManifestPlaces';
import type { RoleMechManifest } from '@src/domain.objects/mech/RoleMechManifest';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import {
  ROLE_TRIGG_KINDS,
  type RoleTrigg,
} from '@src/domain.objects/RoleTrigg';
import { discoverSkillExecutables } from '@src/domain.operations/invoke/discoverSkillExecutables';
import { asSkillAddress } from '@src/domain.operations/mech/address/asSkillAddress';
import { asTriggOfSource } from '@src/domain.operations/mech/address/asTriggOfSource';
import { asMechBudgetOfManifestBudget } from '@src/domain.operations/mech/manifest/asMechBudgetOfManifestBudget';
import { asMechFaultsBound } from '@src/domain.operations/mech/manifest/asMechFaultsBound';
import { asRepoMechFileKept } from '@src/domain.operations/mech/manifest/asRepoMechFileKept';
import { asRepoMechManifestOfYaml } from '@src/domain.operations/mech/manifest/asRepoMechManifestOfYaml';
import { asRoleMechFileKept } from '@src/domain.operations/mech/manifest/asRoleMechFileKept';
import { asRoleMechManifestModded } from '@src/domain.operations/mech/manifest/asRoleMechManifestModded';
import { asRoleMechManifestOfYaml } from '@src/domain.operations/mech/manifest/asRoleMechManifestOfYaml';
import { asRoleMechsOfManifest } from '@src/domain.operations/mech/manifest/asRoleMechsOfManifest';
import { asTriggsAllowed } from '@src/domain.operations/mech/manifest/asTriggsAllowed';
import { getAllMechManifestsOfRepo } from '@src/domain.operations/mech/manifest/getAllMechManifestsOfRepo';
import { getAllRoleRefsWithDir } from '@src/domain.operations/mech/manifest/getAllRoleRefsWithDir';
import { getOneRoleMechFileReadFound } from '@src/domain.operations/mech/manifest/getOneRoleMechFileReadFound';
import { getOneSkillOfInvoke } from '@src/domain.operations/mech/manifest/getOneSkillOfInvoke';

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { asMechBudgetLayersCoherent } from './asMechBudgetLayersCoherent';
import { asMechDiskLimitFaults } from './asMechDiskLimitFaults';
import { asRoleMechManifestCoherent } from './asRoleMechManifestCoherent';
import { getAllMechBoxesChosen } from './getAllMechBoxesChosen';
import {
  getAllMechBudgetsChosen,
  type MechBudgetChosen,
  type RoleMechsOfRef,
} from './getAllMechBudgetsChosen';
import { getAllMechDiskKeysUsed } from './getAllMechDiskKeysUsed';
import { getAllMechSources } from './getAllMechSources';
import { getAllMechSourcesOfSkills } from './getAllMechSourcesOfSkills';
import { getAllMechTextsLast } from './getAllMechTextsLast';

/**
 * .what = all that the manifests of a repo say
 *
 * .note = `sources` are the files it was read from, each as it was just before the read
 * .note = `textsNext` are the words to keep, by file, for a later read that a fault hides
 * .note = `roles` have no trigg at an address that the repo forbids; `bans` says which those are, and which triggs
 *   of a `mech.yml` each one left out
 * .note = `disksUnkept` are the disk keys of packages on skills that this repo made keepers: no fault, and
 *   `cost` says so (F335)
 */
export interface MechsOfRepo {
  sources: ReturnType<typeof getAllMechSources>;
  textsNext: Record<string, string>;
  roles: RoleMechsOfRef[];
  chosen: MechBudgetChosen[];
  boxes: ReturnType<typeof getAllMechBoxesChosen>;
  disksUnkept: { skill: string; key: MechBudgetKey }[];
  repoBudget: MechBudgetLayers;
  bans: { source: string; reason: string; leftOut: RoleTrigg[] }[];
  faults: MechManifestFault[];
}

/**
 * .what = every manifest here, read as one: what each role has, each limit, and each fault there was
 * .why = the flat file and the hooks are two results of one read, so neither can differ from the other.
 *   and what is sound comes back whatever else is not: a fault is in the list, never a throw (`[i020]`)
 *
 * .note = what a fault hides stays as it last was, from the words of that file as it was last whole
 */
export const getAllMechsOfRepo = async (
  _input: Record<string, never>,
  context: ContextCli,
): Promise<MechsOfRepo> => {
  const { gitroot } = context;

  // stat each source, then read it: an edit between the two is then seen by the next start
  const refsWithDir = getAllRoleRefsWithDir({ gitroot });
  const sources = getAllMechSources({ gitroot, refs: refsWithDir });
  const sourcesOfSkills = getAllMechSourcesOfSkills({
    gitroot,
    refs: refsWithDir,
  });
  const reads = getAllMechManifestsOfRepo({ gitroot });
  const skills = discoverSkillExecutables({ repoPath: gitroot });

  // the repo's own words, and what a fault hides as it last was
  const textsLast = getAllMechTextsLast({ gitroot });
  const textsNext: Record<string, string> = {};
  const repo = ((): ReturnType<typeof asRepoMechFileKept> & {
    faults: MechManifestFault[];
  } => {
    if (!reads.repo) return { manifest: {}, places: {}, faults: [] };
    const { file, lost, text } = reads.repo;
    const textLast = textsLast[file];
    const textKept = lost === 'none' ? text : textLast;
    if (typeof textKept === 'string') textsNext[file] = textKept;
    const kept = asRepoMechFileKept({
      now: reads.repo,
      last:
        textLast === undefined
          ? null
          : asRepoMechManifestOfYaml({ text: textLast, file }).manifest,
    });
    return {
      ...kept,
      faults: asMechFaultsBound({
        faults: reads.repo.faults,
        of: 'repo',
        now: reads.repo.manifest,
        kept: kept.manifest,
      }),
    };
  })();
  const faults: MechManifestFault[] = [
    ...(await getAllFaultsOfTree({ refs: refsWithDir }, context)),
    ...repo.faults,
    ...reads.faults,
  ];

  // each role's own words with its mod over them, by the same rule
  const roles = reads.roles.flatMap(({ ref, status }): RoleWordsHere[] => {
    if (status.word === 'gone') return [];
    if (status.word === 'none')
      return [{ ref, status: 'none', manifest: null, places: {} }];
    const [own, mod] = Array.from([status.own, status.mod], (now) => {
      if (!now) return { manifest: {}, places: {}, lost: 'none' };
      const read = getOneRoleMechFileReadFound({
        gitroot,
        ref,
        read: now,
        skills,
      });

      // a skill that it names isn't here, so where one lands is a source too
      if (read.faults.length > now.faults.length)
        for (const source of sourcesOfSkills)
          if (!sources.includes(source)) sources.push(source);
      const textLast = textsLast[read.file];
      const textKept = read.lost === 'none' ? read.text : textLast;
      if (typeof textKept === 'string') textsNext[read.file] = textKept;
      const by = now === status.mod ? 'mod' : 'role';
      const kept = asRoleMechFileKept({
        now: read,
        last:
          textLast === undefined
            ? null
            : asRoleMechManifestOfYaml({
                text: textLast,
                file: read.file,
                owner: 'here',
                by,
              }).manifest,
      });
      faults.push(
        ...asMechFaultsBound({
          faults: read.faults,
          of: by,
          now: read.manifest,
          kept: kept.manifest,
        }),
      );
      return { ...kept, lost: read.lost };
    });
    if (!own || !mod) return [];
    const modded = asRoleMechManifestModded({ role: own, mod });
    faults.push(...modded.faults);
    const { manifest, places } = modded;
    const isWhole = own.lost === 'none' && mod.lost === 'none';
    return [{ ref, status: isWhole ? 'read' : 'unread', manifest, places }];
  });

  // what all of the repo may use, and which triggs it limits or forbids
  const repoLayers = asMechBudgetLayersCoherent({
    budget: repo.manifest.budget ?? {},
    places: repo.places,
  });
  const repoBudget = asRoleMechsOfManifest({
    repo: '.this',
    role: '',
    manifest: { budget: repoLayers.budget },
    skills: [],
  }).budget;
  const triggsOfRepo = ROLE_TRIGG_KINDS.flatMap(
    (kind) => repo.manifest.triggs?.[kind] ?? [],
  );
  const limits = triggsOfRepo.flatMap(({ source, budget }) =>
    budget
      ? [{ trigg: source, budget: asMechBudgetOfManifestBudget({ budget }) }]
      : [],
  );
  const bans = triggsOfRepo.flatMap(({ source, forbid }) =>
    forbid ? [{ source, reason: forbid.reason }] : [],
  );

  // which skills are keepers, and by whose word, so a trigg of one is known in any role
  const keepers = roles.flatMap(({ ref, manifest, places }) =>
    Object.entries(manifest?.skills ?? {}).flatMap(([name, skill]) =>
      skill.keeper
        ? [
            {
              address: asSkillAddress({ ...ref, skill: name }),
              saidBy: places[`skills.${name}.keeper`]?.owner ?? 'here',
            },
          ]
        : [],
    ),
  );
  const getOneKeeperOfInvoke = (invoke: string) => {
    const { skill } = getOneSkillOfInvoke({ invoke, skills });
    const address = skill && asSkillAddress({ ...skill, skill: skill.slug });
    return keepers.find((one) => one.address === address);
  };

  // what each role has, with no value that can't be kept
  const faultsOfWhole: MechManifestFault[] = [...repoLayers.faults];
  const disksUnkept: (MechsOfRepo['disksUnkept'][number] & {
    ref: RoleLinkRef;
  })[] = [];
  const triggsLeftOut: RoleTrigg[] = [];
  const mechsOfRoles: RoleMechsOfRef[] = Array.from(
    roles,
    ({ ref, status, manifest, places }) => {
      const invokes = ROLE_TRIGG_KINDS.flatMap((kind) =>
        (manifest?.triggs?.[kind] ?? []).flatMap((trigg) => [trigg.invoke]),
      );
      const coherent = manifest
        ? asRoleMechManifestCoherent({
            manifest,
            places,
            callsOfKeepers: invokes.flatMap((invoke) => {
              const keeper = getOneKeeperOfInvoke(invoke);
              return keeper ? [{ invoke, saidBy: keeper.saidBy }] : [];
            }),
          })
        : null;
      faultsOfWhole.push(...(coherent?.faults ?? []));
      disksUnkept.push(
        ...(coherent?.disksUnkept ?? []).flatMap(({ name, key }) => [
          { ref, skill: asSkillAddress({ ...ref, skill: name }), key },
        ]),
      );
      const mechs = asRoleMechsOfManifest({
        ...ref,
        manifest: coherent?.manifest ?? null,
        skills,
      });
      const { allowed, leftOut } = asTriggsAllowed({
        triggs: mechs.triggs,
        bans,
      });
      triggsLeftOut.push(...leftOut.flatMap(({ trigg }) => [trigg]));
      return { ref, status, mechs: { ...mechs, triggs: allowed } };
    },
  );

  // the limits of each invocation, and of each box
  const chosen = getAllMechBudgetsChosen({
    roles: mechsOfRoles,
    skills,
    repo: repoBudget,
    limits,
  });
  const boxes = getAllMechBoxesChosen({
    roles: mechsOfRoles,
    repo: repoBudget,
  });
  faultsOfWhole.push(
    ...asMechDiskLimitFaults({
      files: [
        { ref: null, places: repo.places },
        ...Array.from(roles, ({ ref, places }) => ({ ref, places })),
      ],
      used: getAllMechDiskKeysUsed({ chosen }),
      unkept: disksUnkept,
    }),
  );

  // a value from last words has no line to name, and was told as it was read
  faults.push(...faultsOfWhole.filter((fault) => fault.file !== ''));

  return {
    sources,
    textsNext,
    roles: mechsOfRoles,
    chosen,
    boxes,
    disksUnkept,
    repoBudget,
    bans: Array.from(bans, (ban) => ({
      ...ban,
      leftOut: triggsLeftOut.filter(
        (one) => asTriggOfSource(one).trigg?.address === ban.source,
      ),
    })),
    faults,
  };
};

/**
 * .what = what one role says of its mechs, its mod included; `manifest` is null where it says naught
 */
interface RoleWordsHere {
  ref: RoleLinkRef;
  status: RoleMechsOfRef['status'];
  manifest: RoleMechManifest | null;
  places: MechManifestPlaces;
}

/**
 * .what = the fault of an `actors.yml` that hides who carries each role; none where there is no such file
 * .why = the budgets need no actor. it is told here since this is what each stop reads (F274)
 */
const getAllFaultsOfTree = async (
  input: { refs: RoleLinkRef[] },
  context: ContextCli,
): Promise<MechManifestFault[]> => {
  if (!existsSync(join(context.gitroot, '.agent', 'actors.yml'))) return [];
  const { getAllRolesOfTree } = await import(
    '@src/domain.operations/actor/manifest/getAllRolesOfTree'
  );
  const { fault } = await getAllRolesOfTree(input, context);
  return fault ? [fault] : [];
};
