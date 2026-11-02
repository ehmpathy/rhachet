import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import type { RoleSlug } from '@src/domain.objects/RoleSlug';

/**
 * .what = the roles a fresh or legacy repo actor record is seeded with: every linked
 *         package slug, plus `any` when `role=any` is linked
 * .why = a `.this` role other than `any` is a lens, enrolled by name; it boots by default
 *        only once `rhx init +<slug>` records it (F2, F7). a lens a legacy list named by hand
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
    (ref) => ref.repo === '.this' && ref.role === 'any',
  )
    ? ['any']
    : [];
  return [...new Set([...slugsAny, ...slugsPackage])].sort();
};
