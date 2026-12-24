import type { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';

import { getOneCloneByRef } from '../getOneCloneByRef';
import { getOneCloneBrainPin } from './getOneCloneBrainPin';

/**
 * .what = the brain pin held by the clone a slug names today, or null
 * .why = a rebind of a dead slug mints a fresh serial, so the pin on the prior serial is
 *   left behind. enroll reads it before the findsert, so it can say the rebound seat
 *   starts unpinned and hand over the re-pin
 */
export const getOneCloneBrainPinBySlug = (input: {
  repoPath: string;
  slug: string | null;
}): CloneBrainPin | null => {
  if (input.slug === null) return null;
  const clone = getOneCloneByRef({
    repoPath: input.repoPath,
    ref: { by: 'slug', slug: input.slug },
  });
  return clone === null ? null : getOneCloneBrainPin({ clone });
};
