import { ContextCli } from '@src/domain.objects/ContextCli';
import type { RoleSlug } from '@src/domain.objects/RoleSlug';
import { getAllRepoThisRoleSlugs } from '@src/domain.operations/role/getAllRepoThisRoleSlugs';

import { getOneRepoActorRecord } from './getOneRepoActorRecord';

/**
 * .what = the lenses of this repo: each `.this` role dir the repo actor record does not name
 * .why = a new `role=x/` dir is not ambient, and naught at install says so; a read of the
 *        actors names each one beside the enroll that boots it
 *
 * .note = no record yet → no lenses: the first init seeds it, and a lens is only a lens once
 *         a record exists to omit it
 */
export const getAllRepoActorLenses = (input: {
  repoPath: string;
}): RoleSlug[] => {
  const record = getOneRepoActorRecord({ repoPath: input.repoPath });
  if (!record) return [];
  const slugsThis = getAllRepoThisRoleSlugs(
    {},
    new ContextCli({ cwd: input.repoPath, gitroot: input.repoPath }),
  );
  return slugsThis.filter((slug) => !record.roles.includes(slug));
};
