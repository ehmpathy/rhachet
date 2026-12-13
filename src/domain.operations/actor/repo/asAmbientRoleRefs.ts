import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import type { RoleSlug } from '@src/domain.objects/RoleSlug';

import { isRoleAlwaysAmbient } from './isRoleAlwaysAmbient';

/**
 * .what = the linked refs that are ambient: every package ref, `.this/any`, plus each
 *         other `.this` ref whose slug the repo actor record names
 * .why = the one rule of "ambient" (`term=ambient`). a `.this` role is a lens a repo keeps
 *        to enroll by name, so it is ambient only once `rhx init +<slug>` records it;
 *        a package role is ambient whenever it is linked
 *
 * .note = `any` is ambient whenever it is linked, as the converge keeps it in every record and
 *         refuses `-any`. a `role=any` created after the last init boots at once; the next
 *         init records it (F27)
 * .note = order is kept from `refsLinked`, so a render reads the same on every host
 */
export const asAmbientRoleRefs = (input: {
  refsLinked: RoleLinkRef[];
  rolesRecorded: RoleSlug[];
}): RoleLinkRef[] =>
  input.refsLinked.filter(
    (ref) =>
      ref.repo !== '.this' ||
      isRoleAlwaysAmbient({ slug: ref.role }) ||
      input.rolesRecorded.includes(ref.role),
  );
