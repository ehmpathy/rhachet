import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';

import { delCloneBrainPin } from './delCloneBrainPin';
import {
  type CloneBrainPinRecord,
  getOneCloneBrainPinRecord,
} from './getOneCloneBrainPinRecord';
import { withCloneBrainPinLock } from './withCloneBrainPinLock';

/**
 * .what = lift one clone's brain pin under its lock, and return the record it lifted
 * .why = the unpin rule: the read of the prior record and the delete run in one locked
 *   section, so a concurrent set or gated say never acts on a pin the unpin just removed.
 *   the lock is this op's own, so no caller has to remember to take it
 *
 * .note = idempotent: an unpinned clone returns `absent` and converges the same; a corrupt
 *   record is cleared too, since it is the exit the corrupt-pin error names
 */
export const delCloneBrainPinUnderLock = (input: {
  clone: CloneOndisk;
}): Promise<{ pinPrior: CloneBrainPinRecord }> =>
  withCloneBrainPinLock({ clone: input.clone }, async () => {
    const pinPrior = getOneCloneBrainPinRecord({ clone: input.clone });
    delCloneBrainPin({ clone: input.clone });
    return { pinPrior };
  });
