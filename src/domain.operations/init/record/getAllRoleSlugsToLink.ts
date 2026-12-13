import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import type { RoleSlug } from '@src/domain.objects/RoleSlug';

/**
 * .what = each recorded package role that is installed and not yet linked
 * .why = the record names every package role to link; init links the ones a fresh clone or a
 *        hand edit left unlinked, and never a `.this` role, which needs no link
 */
export const getAllRoleSlugsToLink = (input: {
  rolesRecorded: RoleSlug[];
  slugsInstalled: RoleSlug[];
  refsLinked: RoleLinkRef[];
}): RoleSlug[] =>
  input.rolesRecorded.filter(
    (slug) =>
      input.slugsInstalled.includes(slug) &&
      !input.refsLinked.some((ref) => ref.role === slug),
  );
