import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import type { RoleSlug } from '@src/domain.objects/RoleSlug';

import {
  isRoleAlwaysAmbient,
  ROLE_SLUG_ALWAYS_AMBIENT,
} from './isRoleAlwaysAmbient';

/**
 * .what = the roles a fresh or uncurated repo actor record is seeded with: every linked
 *         package slug, plus `any` when `role=any` is linked
 * .why = a `.this` role other than `any` is a lens, enrolled by name; it is ambient
 *        only once `rhx init +<slug>` records it (F2, F7). a lens a role list named by hand
 *        drops too, and the init report names it beside the command that restores it (F12)
 *
 * .note = sorted and unique, so a seed reads the same on every host and diffs cleanly in a pr
 */
export const asRepoActorRecordSeed = (input: {
  refsLinked: RoleLinkRef[];
}): RoleSlug[] => {
  const slugsPackage = input.refsLinked
    .filter((ref) => ref.repo !== '.this')
    .map((ref) => ref.role);
  const slugsAny = input.refsLinked.some(
    (ref) => ref.repo === '.this' && isRoleAlwaysAmbient({ slug: ref.role }),
  )
    ? [ROLE_SLUG_ALWAYS_AMBIENT]
    : [];
  return [...new Set([...slugsAny, ...slugsPackage])].sort();
};
