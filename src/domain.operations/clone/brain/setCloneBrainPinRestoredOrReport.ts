import type { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';
import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';
import { isErrnoFault } from '@src/infra/filesystem/isErrnoFault';

import { setCloneBrainPinRestored } from './setCloneBrainPinRestored';

/**
 * .what = restore the prior pin after a failed say; a restore fault is reported, not thrown
 * .why = the say's error is the verdict the caller retries on; a fault in this cleanup
 *   must not replace it, yet it must not vanish either
 *
 * .note = the catch allowlists fs faults (an errno code) alone; each reaches
 *   `onRestoreFault`, which the cli prints to stderr. any other throw is a defect and
 *   surfaces unchanged
 */
export const setCloneBrainPinRestoredOrReport = (
  input: {
    clone: CloneOndisk;
    pinPrior: CloneBrainPin | null;
    pinWritten: CloneBrainPin;
  },
  context: { onRestoreFault: (input: { error: Error }) => void },
): { restored: boolean } => {
  try {
    return setCloneBrainPinRestored(input);
  } catch (error) {
    // only an fs fault is the restore's own failure; a code defect surfaces as is
    if (!isErrnoFault(error)) throw error;
    context.onRestoreFault({ error });
    return { restored: false };
  }
};
