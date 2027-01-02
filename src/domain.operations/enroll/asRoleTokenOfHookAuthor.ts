import { asRoleSlugOfHookAuthor } from '@src/domain.operations/brains/asRoleSlugOfHookAuthor';

/**
 * .what = the pinned `repo/role` token an author names, else null
 * .why = a link is named by its pinned token, so an author must be read in the same form to be matched
 *
 * .note = an author with no `repo=` or no `role=` cannot be pinned: it is null
 */
export const asRoleTokenOfHookAuthor = (input: {
  author: string;
}): string | null => {
  const repo = input.author
    .split('/')
    .find((part) => part.startsWith('repo='))
    ?.slice('repo='.length);
  const role = asRoleSlugOfHookAuthor({ author: input.author });
  // an author that cannot be pinned names no linkable role, so it has no token
  if (!repo || !role) return null;

  return `${repo}/${role}`;
};
