/**
 * .what = the repo and role an author names (`repo=<repo>/role=<role>`), or null where it names none
 * .why = a rule's author is the one key that joins it to its role's mech.yml
 *
 * .note = each slug is a single path segment: a slash in either is no author
 */
export const asMechRepoRoleOfAuthor = (input: {
  author: string;
}): { repoSlug: string; roleSlug: string } | null => {
  const found = /^repo=([^/]+)\/role=([^/]+)$/.exec(input.author);
  if (!found) return null;
  return { repoSlug: found[1]!, roleSlug: found[2]! };
};
