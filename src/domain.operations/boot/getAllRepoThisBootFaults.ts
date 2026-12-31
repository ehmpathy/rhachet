import { asRoleDirCoordinates } from '@src/domain.operations/mods/asRoleDirCoordinates';

import { dirname } from 'node:path';
import type { RoleBootSkipped } from './BrainDirBootRender';
import { getAllRepoBootSpecPaths } from './getAllRepoBootSpecPaths';
import { getAllRepoThisRolesWithNoBootSpec } from './getAllRepoThisRolesWithNoBootSpec';
import { GLOBS_REPO_THIS_BOOT } from './getOneRepoThisBootFingerprint';
import { getOneRoleBootOrSkipped } from './getOneRoleBootOrSkipped';

/**
 * .what = each `.agent/repo=.this` role that a boot would be written without, and why
 * .why = such a role stops no init and no enroll, so the stop has to ask for its fix (`[i020]`)
 *
 * .note = it asks the render itself, so a stop and a boot never disagree on what is left out
 */
export const getAllRepoThisBootFaults = async (input: {
  cwd: string;
}): Promise<RoleBootSkipped[]> => {
  const { paths } = await getAllRepoBootSpecPaths({
    cwd: input.cwd,
    globs: GLOBS_REPO_THIS_BOOT,
  });
  const boots = await Promise.all(
    paths.flatMap((path) => {
      const at = asRoleDirCoordinates({ roleDir: dirname(path) });
      if (!at) return [];
      return [
        getOneRoleBootOrSkipped({
          ref: { repo: at.repo, role: at.role, subjects: null },
          repoPath: input.cwd,
        }),
      ];
    }),
  );
  return [
    ...boots.flatMap((one) => ('error' in one ? [one] : [])),
    ...getAllRepoThisRolesWithNoBootSpec({ cwd: input.cwd }),
  ];
};
