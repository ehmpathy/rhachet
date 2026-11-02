import type { RoleSlug } from '@src/domain.objects/RoleSlug';

import { isRepoActorRecordLegacy } from './isRepoActorRecordLegacy';

/**
 * .what = the ambient roles the repo actor record curates, or null when it curates none yet —
 *         the record is absent, or it is legacy
 * .why = every reader of the ambient set (the hook sync, the ambient role refs) falls back to
 *        a seed in both cases, until the next `rhx init` converges the record. one owner of
 *        "absent or legacy", so the readers never drift on it
 */
export const getRepoActorRecordCuratedRolesOrNull = (input: {
  record: { roles: RoleSlug[]; rolesCurated: boolean } | null;
}): RoleSlug[] | null => {
  if (input.record === null) return null;
  if (isRepoActorRecordLegacy({ record: input.record })) return null;
  return input.record.roles;
};
