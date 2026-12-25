import type { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';

import { getOneCloneByRef } from '../getOneCloneByRef';
import { getOneCloneBrainPinRecord } from './getOneCloneBrainPinRecord';

/**
 * .what = the brain pin on the clone a slug names today, or null
 * .why = a rebind of a dead slug mints a fresh serial, so the pin on the prior serial is
 *   left behind. enroll reads it before the findsert, so it can say the rebound seat
 *   starts unpinned and hand over the re-pin
 *
 * .note = a courtesy read: a corrupt pin record reads as null, so a bad file on a dead
 *   serial never aborts the spawn the notice rides beside
 */
export const getOneCloneBrainPinBySlug = (input: {
  repoPath: string;
  slug: string | null;
}): CloneBrainPin | null => {
  // a slugless enroll never rebinds, so it owes no notice
  if (input.slug === null) return null;

  // find the slug's clone today; none means no prior pin
  const clone = getOneCloneByRef({
    repoPath: input.repoPath,
    ref: { by: 'slug', slug: input.slug },
  });
  if (clone === null) return null;

  // only a whole pin earns a notice
  const record = getOneCloneBrainPinRecord({ clone });
  return record.status === 'pinned' ? record.pin : null;
};
