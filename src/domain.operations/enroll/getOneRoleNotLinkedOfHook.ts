import { asRoleSlugOfHookAuthor } from '@src/domain.operations/brains/asRoleSlugOfHookAuthor';
import { isHookOfRepoSweep } from '@src/domain.operations/mods/isHookOfRepoSweep';

import { isHookAuthorOfEnrolledRoles } from './isHookAuthorOfEnrolledRoles';

/**
 * .what = the `repo/role` a hook names when no link carries it, else null
 * .why = a hook of a role no link names can load at no clone, so it is a leak, not a hook
 *
 * .note = a hook with no author, or an author with no `role=`, names no role: it is null, so it stays
 * .note = the stop sweep is the repo's, never a role's: it is null whoever carries it
 *   (`isHookOfRepoSweep`), so a repo that links no `.this` role keeps it
 * .note = a link matches by its pinned `repo/role`, never its bare slug, so one repo's `achiever`
 *   never vouches for another's
 */
export const getOneRoleNotLinkedOfHook = (input: {
  author: string | undefined;
  command: string;
  rolesLinked: string[];
}): string | null => {
  if (!input.author) return null;
  if (isHookOfRepoSweep({ author: input.author, command: input.command }))
    return null;

  // no role segment, or a linked role → the hook stays
  const isLinked = isHookAuthorOfEnrolledRoles({
    author: input.author,
    roles: input.rolesLinked,
  });
  if (isLinked !== false) return null;

  // name it as a pinned token, the form a link is named in
  const repo = input.author
    .split('/')
    .find((part) => part.startsWith('repo='))!
    .slice('repo='.length);
  return `${repo}/${asRoleSlugOfHookAuthor({ author: input.author })!}`;
};
