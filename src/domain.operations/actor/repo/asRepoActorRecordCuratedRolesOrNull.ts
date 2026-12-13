import type { RoleSlug } from '@src/domain.objects/RoleSlug';

import { isRepoActorRecordUncurated } from './isRepoActorRecordUncurated';

/**
 * .what = the ambient roles the repo actor record curates, or null when it curates none yet —
 *         the record is absent, or it is uncurated
 * .why = every reader of the ambient set (the hook sync, the ambient role refs) falls back to
 *        a seed in both cases, until the next `rhx init` converges the record. one owner of
 *        "absent or uncurated", so the readers never drift on it
 */
export const asRepoActorRecordCuratedRolesOrNull = (input: {
  record: { roles: RoleSlug[]; rolesCurated: boolean } | null;
}): RoleSlug[] | null => {
  if (input.record === null) return null;
  if (isRepoActorRecordUncurated({ record: input.record })) return null;
  return input.record.roles;
};
