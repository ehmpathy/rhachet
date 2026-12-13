import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import type { RoleSlug } from '@src/domain.objects/RoleSlug';

/**
 * .what = the `repo/role` specifier of each linked package role the record does not name
 * .why = the record is the one list of package roles; a link it does not name is removed
 *
 * .note = naught while a package fails to load: its roles are hidden, so a link may look
 *         unrecorded when it is not, and a broken install must never shed a link
 */
export const getAllRoleSpecifiersToUnlink = (input: {
  rolesRecorded: RoleSlug[];
  refsLinked: RoleLinkRef[];
  hasPackageErrors: boolean;
}): string[] => {
  if (input.hasPackageErrors) return [];
  return input.refsLinked
    .filter((ref) => !input.rolesRecorded.includes(ref.role))
    .map((ref) => `${ref.repo}/${ref.role}`);
};
