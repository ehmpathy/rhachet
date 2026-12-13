import type { RoleSlug } from '@src/domain.objects/RoleSlug';

/**
 * .what = the one `.this` role slug that is ambient whenever it is linked
 * .why = `term=ambient`: every other `.this` role is a lens, ambient only once the record names it
 */
export const ROLE_SLUG_ALWAYS_AMBIENT: RoleSlug = 'any';

/**
 * .what = whether a `.this` role slug is the always-ambient one
 * .why = one predicate for every reader and writer of the record, so the rule has one home
 */
export const isRoleAlwaysAmbient = (input: { slug: string }): boolean =>
  input.slug === ROLE_SLUG_ALWAYS_AMBIENT;
