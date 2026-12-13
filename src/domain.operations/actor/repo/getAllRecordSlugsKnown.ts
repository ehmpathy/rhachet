import type { RoleSlug } from '@src/domain.objects/RoleSlug';

/**
 * .what = the slugs the record converge may keep: every `.this` role and every installed
 *         package role, plus every recorded slug while a package fails to load
 * .why = a package that fails to load hides its roles, so a broken install must never shrink
 *        the record: each recorded slug stays known until the install loads whole again
 * .note = each slug once, in first-seen order: a slug two sources name is one known slug
 */
export const getAllRecordSlugsKnown = (input: {
  slugsThis: RoleSlug[];
  slugsInstalled: RoleSlug[];
  slugsRecorded: RoleSlug[];
  hasPackageErrors: boolean;
}): RoleSlug[] => [
  ...new Set([
    ...input.slugsThis,
    ...input.slugsInstalled,
    ...(input.hasPackageErrors ? input.slugsRecorded : []),
  ]),
];
