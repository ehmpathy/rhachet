import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import type { RoleSlug } from '@src/domain.objects/RoleSlug';

/**
 * .what = the linked refs that boot by default: every package ref, plus each `.this` ref
 *         whose slug the repo actor record names
 * .why = the one rule of "ambient" (`term=ambient`). a `.this` role is a lens a repo keeps
 *        to enroll by name, so it boots by default only once `rhx init +<slug>` records it;
 *        a package role is ambient whenever it is linked
 *
 * .note = `any` is ambient because init seeds it into the record, never by a special case here
 * .note = order is kept from `refsLinked`, so a render reads the same on every host
 */
export const asAmbientRoleRefs = (input: {
  refsLinked: RoleLinkRef[];
  rolesRecorded: RoleSlug[];
}): RoleLinkRef[] =>
  input.refsLinked.filter(
    (ref) => ref.repo !== '.this' || input.rolesRecorded.includes(ref.role),
  );
