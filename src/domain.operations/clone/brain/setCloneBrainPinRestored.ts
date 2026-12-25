import type { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';
import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

import { asCloneBrainPinText } from './asCloneBrainPinText';
import { delCloneBrainPin } from './delCloneBrainPin';
import { getCloneBrainPinPath } from './getCloneBrainPinPath';
import { setCloneBrainPin } from './setCloneBrainPin';

/**
 * .what = restore a clone's pin to what it was before a `set --pin` wrote over it, but
 *   only when the pin file still has exactly the record this set wrote
 * .why = a say that fails after the pin write must leave the seat as it began. a peer
 *   `unpin` or `set --pin` that landed while the say ran is the newer intent, so the
 *   restore leaves it be rather than clobber it
 *
 * .note = a compare-then-write, so a writer that lands between the compare and the
 *   restore can still be overwritten; the window is one file read, against the say's
 *   seconds-long window this compare closes
 */
export const setCloneBrainPinRestored = (input: {
  clone: CloneOndisk;
  pinPrior: CloneBrainPin | null;
  pinWritten: CloneBrainPin;
}): { restored: boolean } => {
  // skip the restore if another writer moved the pin since this set wrote it
  const textNow = getFileContentOrNull({
    path: getCloneBrainPinPath({ clone: input.clone }),
  });
  if (textNow !== asCloneBrainPinText({ pin: input.pinWritten }))
    return { restored: false };

  // put back the prior pin, or none
  if (input.pinPrior === null) delCloneBrainPin({ clone: input.clone });
  if (input.pinPrior !== null)
    setCloneBrainPin({ clone: input.clone, pin: input.pinPrior });
  return { restored: true };
};
