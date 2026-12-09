/**
 * .what = substitute the org segment of a key slug
 * .why = enables callers to construct the slug for a different org — e.g. the machine-wide
 *        `@all` twin of an org's key
 *
 * .note = returns null if the slug is malformed (fewer than 3 segments)
 * .note = the twin of `getKeySlugWithEnv`, which swaps the env
 */
export const getKeySlugWithOrg = (input: {
  slug: string;
  org: string;
}): string | null => {
  const parts = input.slug.split('.');
  if (parts.length < 3) return null;
  return `${input.org}.${parts.slice(1).join('.')}`;
};
