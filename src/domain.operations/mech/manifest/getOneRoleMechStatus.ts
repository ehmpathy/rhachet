import { parse as parseYaml } from 'yaml';

import type { MechFileRead } from '@src/domain.objects/mech/MechFileRead';
import type { RoleMechManifest } from '@src/domain.objects/mech/RoleMechManifest';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { getOneRolePackage } from '@src/domain.operations/role/getOneRolePackage';
import { isRoleWantedHere } from '@src/domain.operations/role/isRoleWantedHere';
import { detectPackageManager } from '@src/domain.operations/upgrade/detectPackageManager';
import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';
import { getFileStatOrNull } from '@src/infra/filesystem/getFileStatOrNull';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asRoleMechFileUnread } from './asRoleMechFileUnread';
import type { MechMod } from './getAllMechModsOfRepo';
import { getOneRoleMechFileRead } from './getOneRoleMechFileRead';

/**
 * .what = whether what a role says of its mechs can be read here, and what it says
 *
 * .note = `read`: its file and its mod are each whole. one of them alone may be there
 * .note = `unread`: one of them is hidden, whole or in part, by a fault. what it had before stays
 * .note = `none`: it is wanted here and has no such file, which is no fault
 * .note = `gone`: this repo asks for it no more. never said of a `repo=.this` role
 */
export type RoleMechStatus =
  | {
      word: 'read' | 'unread';
      own: MechFileRead<RoleMechManifest> | null;
      mod: MechFileRead<RoleMechManifest> | null;
    }
  | { word: 'none' }
  | { word: 'gone' };

/**
 * .what = a role's `mech.yml`: `read`, `unread`, `none`, or `gone`
 * .why = the budgets, the hooks, the units, and the keepers' cleanup each take away what a role no
 *   longer has. by one answer, a typo never takes away what a delete would (F230)
 *
 * .note = by files alone, so a skill may wait on it, and a package that won't load is still read
 */
export const getOneRoleMechStatus = (input: {
  ref: RoleLinkRef;
  gitroot: string;
  mods: MechMod[];
}): RoleMechStatus => {
  const { ref, gitroot } = input;
  const rolePackage = getOneRolePackage({ ref, gitroot });
  if (rolePackage && !isRoleWantedHere({ ref, gitroot }))
    return { word: 'gone' };

  // its own file, or why the one it is owed is out of view
  const owner = rolePackage ? 'package' : 'here';
  const file = join(
    '.agent',
    `repo=${ref.repo}`,
    `role=${ref.role}`,
    'mech.yml',
  );
  const found = getOneRoleMechFileRead({ gitroot, file, owner, by: 'role' });
  const what = found
    ? null
    : getOneLackOfFileOwed({ ref, gitroot, file, rolePackage });
  const own =
    found ??
    (what !== null
      ? asRoleMechFileUnread({ file, owner: 'here', what })
      : null);

  // this repo's mod over it
  const fileOfMod = input.mods.find(
    (one) => one.ref.repo === ref.repo && one.ref.role === ref.role,
  )?.file;
  const mod = fileOfMod
    ? getOneRoleMechFileRead({
        gitroot,
        file: fileOfMod,
        owner: 'here',
        by: 'mod',
      })
    : null;
  if (!own && !mod) return { word: 'none' };
  const isWhole = [own, mod].every((one) => !one || one.lost === 'none');
  return { word: isWhole ? 'read' : 'unread', own, mod };
};

/**
 * .what = why a role's file is not here though one is owed, with the one cure; null where none is owed
 */
const getOneLackOfFileOwed = (input: {
  ref: RoleLinkRef;
  gitroot: string;
  file: string;
  rolePackage: ReturnType<typeof getOneRolePackage>;
}): string | null => {
  const { gitroot, rolePackage } = input;
  const isLinked = !!getFileStatOrNull({ path: join(gitroot, input.file) });
  if (!rolePackage)
    return isLinked
      ? 'it is a link that leads nowhere. put the file there, or take the link out'
      : null;

  // the package isn't installed: an init links only what is there
  if (!rolePackage.root)
    return isLinked
      ? `its package, ${rolePackage.name}, is not installed. run \`${detectPackageManager({ cwd: gitroot })} install\``
      : null;

  // it is, and names such a file
  return isMechNamedByPackage({ root: rolePackage.root, role: input.ref.role })
    ? 'its package has one, and the link to it is out of step. run `rhx init`'
    : null;
};

/**
 * .what = whether an installed package's manifest names a `mech.yml` for a role
 *
 * .note = one that won't parse says naught, and is named by whoever loads that package
 */
const isMechNamedByPackage = (input: {
  root: string;
  role: string;
}): boolean => {
  const parsed = ((): unknown => {
    try {
      return parseYaml(
        readFileSync(join(input.root, 'rhachet.repo.yml'), 'utf8'),
      );
    } catch (error) {
      const isKnown =
        asErrnoCode({ error }) !== null ||
        (error instanceof Error && error.name.startsWith('YAML'));
      if (!isKnown) throw error;
      return null;
    }
  })();
  if (typeof parsed !== 'object' || parsed === null) return false;
  if (!('roles' in parsed) || !Array.isArray(parsed.roles)) return false;
  return parsed.roles.some(
    (role: unknown) =>
      typeof role === 'object' &&
      role !== null &&
      'slug' in role &&
      role.slug === input.role &&
      'mech' in role,
  );
};
