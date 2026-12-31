import type { MechFileRead } from '@src/domain.objects/mech/MechFileRead';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type {
  RoleMechManifest,
  RoleMechManifestTrigg,
} from '@src/domain.objects/mech/RoleMechManifest';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import type { RoleSkillFound } from '@src/domain.objects/RoleSkill';
import type { RoleTriggKind } from '@src/domain.objects/RoleTrigg';
import { getAllRoleModNotsOfSkill } from '@src/domain.operations/mods/getAllRoleModNotsOfSkill';
import { getAllNamesWithinEditDistance } from '@src/utils/getAllNamesWithinEditDistance';

import { asMechFileLost } from './asMechFileLost';
import { asPlaceOfMechTrigg } from './asPlaceOfMechTrigg';
import { getOneSkillOfInvoke } from './getOneSkillOfInvoke';

/**
 * .what = one file of a role, less each word of a skill that is not here, with a fault for each
 * .why = the parser sees one file, and a skill is found only by who sees every role. a guard whose
 *   `invoke` was edited to a skill that isn't there is as hidden as one with a typo (F230)
 *
 * .note = a skill that this repo's own mod leaves out is no fault: what is said of it is dropped
 */
export const getOneRoleMechFileReadFound = (input: {
  gitroot: string;
  ref: RoleLinkRef;
  read: MechFileRead<RoleMechManifest>;
  skills: RoleSkillFound[];
}): MechFileRead<RoleMechManifest> => {
  const { gitroot, ref, read, skills } = input;
  const isLeftOut = (skill: { slug: string; role: string | null }): boolean =>
    getAllRoleModNotsOfSkill({
      cwd: gitroot,
      slugSkill: skill.slug,
      slugRole: skill.role,
    }).length > 0;
  const faults: MechManifestFault[] = [];
  const setSkipped = (skipped: { place: string; what: string }): void => {
    const at = read.places[skipped.place];
    faults.push({
      answer: 'skipped',
      file: read.file,
      line: at?.line ?? null,
      place: skipped.place,
      what: skipped.what,
      binds: 'what it last had, till it is fixed',
      owner: at?.owner ?? 'here',
    });
  };

  // each skill it names, by the role's own dir; a plain command goes by its address
  const slugsOfRole = skills.flatMap((one) =>
    one.repo === ref.repo && one.role === ref.role ? [one.slug] : [],
  );
  const named = Object.entries(read.manifest.skills ?? {}).filter(([name]) => {
    if (name.includes('://') || slugsOfRole.includes(name)) return true;
    if (isLeftOut({ slug: name, role: ref.role })) return false;
    const [near] = getAllNamesWithinEditDistance({
      names: slugsOfRole,
      nameTyped: name,
    });
    setSkipped({
      place: `skills.${name}`,
      what: `the role has no skill '${name}'. ${near ? `did you mean '${near}'?` : 'write the name of its file, less the `.sh`'}`,
    });
    return false;
  });

  // each entry, by the skill its call leads to
  const asFound = <TKind extends RoleTriggKind>(
    kind: TKind,
    entries: RoleMechManifestTrigg<TKind>[],
  ): RoleMechManifestTrigg<TKind>[] =>
    entries.filter((entry) => {
      const { lack, call } = getOneSkillOfInvoke({
        invoke: entry.invoke,
        skills,
      });
      if (lack === null) return true;
      if (call && isLeftOut({ slug: call.skill, role: call.role }))
        return false;
      setSkipped({
        place: asPlaceOfMechTrigg({
          kind,
          source: entry.source,
          invoke: entry.invoke,
        }),
        what: lack,
      });
      return false;
    });
  const { hook = [], cron = [], sock = [] } = read.manifest.triggs ?? {};
  const triggs = {
    hook: asFound('hook', hook),
    cron: asFound('cron', cron),
    sock: asFound('sock', sock),
  };
  const faultsAll = [...read.faults, ...faults];
  return {
    ...read,
    manifest: {
      ...read.manifest,
      ...(read.manifest.skills && { skills: Object.fromEntries(named) }),
      ...(read.manifest.triggs && { triggs }),
    },
    faults: faultsAll,
    lost: asMechFileLost({ faults: faultsAll }),
  };
};
