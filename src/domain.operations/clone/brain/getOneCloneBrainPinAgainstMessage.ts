import type { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';
import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';

import { getOneCloneBrainPin } from './getOneCloneBrainPin';
import { isBrainCliModelCommand } from './isBrainCliModelCommand';

/**
 * .what = the pin that refuses a message to a clone, or null when the message may pass
 * .why = only a brain swap meets the pin, so a plain message never reads the pin file;
 *   the say guard reads as one question at its call site
 *
 * .note = a read, then a later pty write: a `set --pin` that lands between this read and
 *   the write does not stop a swap the say already accepted. that window is one socket
 *   probe wide, and a say accepted before the pin was written is not a later swap
 */
export const getOneCloneBrainPinAgainstMessage = (input: {
  clone: CloneOndisk;
  message: string;
}): CloneBrainPin | null => {
  // a message that is no brain swap never meets the pin
  if (!isBrainCliModelCommand({ message: input.message })) return null;
  return getOneCloneBrainPin({ clone: input.clone });
};
