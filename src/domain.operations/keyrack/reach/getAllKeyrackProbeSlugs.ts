import { isPresent } from 'type-fns';

import { getEnvAllFallbackSlug } from '@src/domain.objects/keyrack/getEnvAllFallbackSlug';
import { getKeySlugWithOrg } from '@src/domain.objects/keyrack/getKeySlugWithOrg';
import { isKeyrackSlugRepoBound } from '@src/domain.operations/keyrack/isKeyrackSlugRepoBound';

/**
 * .what = the ordered slugs a reach-aware read should consider for one key — most specific first:
 *         1. the slug as asked                     `ahbode.test.KEY`
 *         2. its env=all twin                      `ahbode.all.KEY`
 *         3. its org=@all twin                     `@all.test.KEY`
 *         4. its org=@all, env=all twin            `@all.all.KEY`
 * .why = every keyrack reader walks this exact list and must never disagree: the lookup
 *        (`getAllKeyrackProbeAddresses`), the enumeration (`getAllKeyrackReachesForSlug`), the
 *        daemon store, the not-granted status probe, and the grant acceptance
 *        (`decideIsKeySlugEqual`, which derives from this list rather than copies it). a copy
 *        cannot fail loud when it drifts, so a shot added here reaches every reader at once
 *
 * .note = an `@all` key covers every org, so shots 3 and 4 serve the demand of any real org. a
 *         machine-wide slug skips them — its twins are shots 1 and 2 already — and so does a bare
 *         or malformed slug, which names no org to cover
 * .note = the order is a guarantee, never incidental: the slug as asked is always shot 1, so an
 *         org's own key always outranks the `@all` key; and an org's own `env=all` key outranks
 *         `@all` at the asked env. four is the last shot
 * .note = a slug already at `env=all` yields `[org.all.KEY, @all.all.KEY]` — its twins collapse,
 *         never duplicate
 * .note = the daemon store walks this list inside the long-lived daemon process, which keeps the
 *         code it started with. a change here reaches a host's live daemon only after
 *         `rhx keyrack daemon prune` (`spec.daemon-prune-behavior.md`)
 */
export const getAllKeyrackProbeSlugs = (input: { slug: string }): string[] => {
  // shots 1 and 2: the slug as asked, then its env=all twin
  const slugForEnvAll = getEnvAllFallbackSlug({ for: { slug: input.slug } });
  const slugsOfOwnOrg = slugForEnvAll
    ? [input.slug, slugForEnvAll]
    : [input.slug];

  // only a real org's demand reaches for the machine-wide key
  if (!isKeyrackSlugRepoBound({ slug: input.slug })) return slugsOfOwnOrg;

  // shots 3 and 4: the same pair, under the machine-wide org
  const slugsOfMachineWide = slugsOfOwnOrg
    .map((slug) => getKeySlugWithOrg({ slug, org: '@all' }))
    .filter(isPresent);
  return [...slugsOfOwnOrg, ...slugsOfMachineWide];
};
