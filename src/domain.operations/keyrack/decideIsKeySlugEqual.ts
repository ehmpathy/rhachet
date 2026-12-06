import { getAllKeyrackProbeSlugs } from './reach/getAllKeyrackProbeSlugs';

/**
 * .what = decide if a slug satisfies a request for a given env
 * .why = centralizes env match with env=all fallback
 *
 * .note = returns true if slug's env matches requested env OR slug's env is 'all'
 */
export const decideIsKeySlugForEnv = (input: {
  slug: string;
  env: string;
}): boolean => {
  const parts = input.slug.split('.');
  if (parts.length < 3) return false;
  const slugEnv = parts[1];
  return slugEnv === input.env || slugEnv === 'all';
};

/**
 * .what = decide if a proposed slug satisfies a desired slug
 * .why = the daemon walks the probe list and hands back the entry under the slug that ANSWERED
 *        (`ahbode.all.KEY`, `@all.test.KEY`, ...), so a grant read must accept each shot of that
 *        same list — no more, no fewer
 *
 * .note = derived from `getAllKeyrackProbeSlugs`, never a copy of it. a copy that lags one shot
 *         behind lets the daemon find a grant that this check then rejects as "not the slug
 *         asked for" — a silent miss with the key unlocked
 */
export const decideIsKeySlugEqual = (input: {
  desired: string;
  proposed: string;
}): boolean =>
  getAllKeyrackProbeSlugs({ slug: input.desired }).includes(input.proposed);
