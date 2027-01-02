import type { getLinkedRolesWithHooks } from '@src/domain.operations/brains/getLinkedRolesWithHooks';
import { asRepoSlugKind } from '@src/domain.operations/role/asRepoSlugKind';
import { isRoleWantedHere } from '@src/domain.operations/role/isRoleWantedHere';

/**
 * .what = whether a role that discovery could not read has its installed hooks left alone
 * .why = only a package that could not be read, of a role still wanted here, leaves open what
 *   that role declares. a role absent from a registry that was read has its answer: it is gone
 *
 * .note = a `repo=.this` role has no package. one that a fault hides is in the roster itself, as read in
 *   part, so it is spared there
 */
export const isRoleHooksSpared = (input: {
  fault: Awaited<ReturnType<typeof getLinkedRolesWithHooks>>['errors'][number];
  gitroot: string;
}): boolean => {
  const { repoSlug, roleSlug, phase } = input.fault;
  if (phase === 'find') return false;
  if (asRepoSlugKind({ slug: repoSlug }) !== 'package') return false;
  return isRoleWantedHere({
    ref: { repo: repoSlug, role: roleSlug },
    gitroot: input.gitroot,
  });
};
