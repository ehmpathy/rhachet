import type { KeyrackGrantAttempt } from '@src/domain.objects/keyrack/KeyrackGrantAttempt';

import { asKeyrackAttemptSlug } from '../asKeyrackAttemptSlug';
import { getAllKeyrackSlugsForOrgFilter } from './getAllKeyrackSlugsForOrgFilter';

/**
 * .what = narrow a set of grant attempts to those whose slug carries one org
 * .why = `source`'s bare sweep advertises `--org` in its help, and a flag a human can read but
 *        the code never consults is a published contract that partially works — the friction
 *        hazard a help line makes a promise about. this is what makes the promise true
 *
 * .note = the slug is read through `asKeyrackAttemptSlug`, so a locked or absent attempt is
 *         narrowed on the same axis as a granted one. to filter granted attempts alone would
 *         drop the very rows that TELL a human a key is locked
 * .note = the org-segment rule is DELEGATED to `getAllKeyrackSlugsForOrgFilter`, which builds on
 *         `getAllKeyrackSlugsForOrg`, so the segment is parsed one way for every verb. this
 *         filter DIFFERS from the plain org filter on purpose: a real org's repo sweep also keeps
 *         the `@all` answers to its demands, and `unlock`, `list`, and `status` read their
 *         own sets with the plain one
 */
export const getAllKeyrackAttemptsForOrg = (input: {
  attempts: KeyrackGrantAttempt[];

  /** .what = the literal org segment to keep, or null for no filter */
  org: string | null;
}): KeyrackGrantAttempt[] => {
  if (!input.org) return input.attempts;

  const slugsAsked = input.attempts.map((attempt) =>
    asKeyrackAttemptSlug({ attempt }),
  );
  const slugsForOrg = new Set(
    getAllKeyrackSlugsForOrgFilter({ slugs: slugsAsked, org: input.org }),
  );

  return input.attempts.filter((attempt) =>
    slugsForOrg.has(asKeyrackAttemptSlug({ attempt })),
  );
};
