import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { REPO_MECH_FILE } from '@src/domain.operations/mech/manifest/getAllMechManifestsOfRepo';
import { getAllRepoDirsOfKind } from '@src/domain.operations/role/getAllRepoDirsOfKind';
import { getOneRolePackage } from '@src/domain.operations/role/getOneRolePackage';
import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

import { statSync } from 'node:fs';
import { join } from 'node:path';
import type { MechSource } from './asMechBudgetsText';

/**
 * .what = each file and dir that a budget here may come from, as it is now, there or not
 * .why = the gate compares these ahead of each start, so a cap written in a storm binds the very next
 *   invocation (F146). one that isn't there yet is named too, so it is seen as it appears
 *
 * .note = ask it before any of them is read: an edit that lands between the two then leaves the older
 *   stat here, and is seen
 */
export const getAllMechSources = (input: {
  gitroot: string;
  refs: RoleLinkRef[];
}): MechSource[] => {
  const { gitroot, refs } = input;
  const agentDir = join(gitroot, '.agent');
  const dirs = [
    '.agent',
    ...Array.from(
      getAllRepoDirsOfKind({ agentDir, kinds: ['native', 'mods', 'package'] }),
      (name) => join('.agent', name),
    ),
  ];
  const packages = [
    ...refs.flatMap((ref) => {
      const rolePackage = getOneRolePackage({ ref, gitroot });
      return rolePackage ? [rolePackage.name] : [];
    }),
    ...getAllPackagesOfActors({ gitroot }),
  ];
  const slugsOfPackages = refs.flatMap((ref) =>
    ref.repo === '.this' ? [] : [ref.role],
  );
  const files = [
    REPO_MECH_FILE,
    '.agent/actors.yml',
    ...Array.from(refs, (ref) =>
      join('.agent', `repo=${ref.repo}`, `role=${ref.role}`, 'mech.yml'),
    ),
    ...slugsOfPackages.flatMap((slug) => {
      const dir = join('.agent', 'repo=.mods', `role=${slug}`);
      return [join(dir, 'mech.yml'), join(dir, 'boot.yml')];
    }),
    ...Array.from(packages, (name) =>
      join('node_modules', name, 'rhachet.repo.yml'),
    ),
  ];
  return [
    ...Array.from(new Set(files), (path) => ({
      path,
      kind: 'file' as const,
      stat: getOneStatOrNull({ path: join(gitroot, path) }),
    })),
    ...Array.from(new Set(dirs), (path) => ({
      path,
      kind: 'dir' as const,
      stat: getOneStatOrNull({ path: join(gitroot, path) }),
    })),
  ];
};

/**
 * .what = each package that `actors.yml` takes an actor from
 * .why = by its words alone, since a file that won't parse is still mended by an install
 */
const getAllPackagesOfActors = (input: { gitroot: string }): string[] => {
  const text = ((): string => {
    try {
      const path = join(input.gitroot, '.agent', 'actors.yml');
      return getFileContentOrNull({ path }) ?? '';
    } catch (error) {
      if (asErrnoCode({ error }) === null) throw error;
      return '';
    }
  })();
  return Array.from(
    text.matchAll(/@([\w.-]+)\/[\w.-]+/g),
    ([, repo]) => `rhachet-roles-${repo}`,
  );
};

/**
 * .what = when a file last changed, and its size, by whatever its link leads to; null where it leads
 *   nowhere, or no one may look
 */
const getOneStatOrNull = (input: { path: string }): MechSource['stat'] => {
  try {
    const { mtimeNs, size } = statSync(input.path, { bigint: true });
    return { mtimeNs, size };
  } catch (error) {
    if (asErrnoCode({ error }) === null) throw error;
    return null;
  }
};
