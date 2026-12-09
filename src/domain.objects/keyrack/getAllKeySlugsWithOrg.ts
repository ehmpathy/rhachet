import { isPresent } from 'type-fns';

import { getKeySlugWithOrg } from './getKeySlugWithOrg';

/**
 * .what = substitute the org segment of each key slug, in order
 * .why = enables callers to name a whole set of slugs under another org — e.g. the machine-wide
 *        `@all` twins of an org's own probe shots
 *
 * .note = a malformed slug (fewer than 3 segments) has no twin and is dropped
 */
export const getAllKeySlugsWithOrg = (input: {
  slugs: string[];
  org: string;
}): string[] =>
  input.slugs
    .map((slug) => getKeySlugWithOrg({ slug, org: input.org }))
    .filter(isPresent);
