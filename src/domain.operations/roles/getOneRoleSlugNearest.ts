import { distance } from 'fastest-levenshtein';

/**
 * .what = the candidate role slug nearest a typed slug, within a third of its length; null when none
 *         is near
 * .why = a typo earns a did-you-mean wherever a role is named — enroll, clone, init — and one
 *        rule for "near" keeps each suggestion the same
 */
export const getOneRoleSlugNearest = (input: {
  role: string;
  candidates: string[];
}): string | null => {
  const ranked = input.candidates
    .filter((candidate) => candidate !== input.role)
    .map((candidate) => ({ candidate, dist: distance(input.role, candidate) }))
    .sort((a, b) => a.dist - b.dist);
  const best = ranked[0];
  if (!best) return null;
  return best.dist <= Math.ceil(input.role.length / 3) ? best.candidate : null;
};
