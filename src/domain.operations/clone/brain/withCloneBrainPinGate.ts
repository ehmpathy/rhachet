import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';

import { asCloneBrainPinRefusal } from './asCloneBrainPinRefusal';
import { getOneCloneBrainPin } from './getOneCloneBrainPin';
import { isBrainCliModelCommand } from './isBrainCliModelCommand';
import { withCloneBrainPinLock } from './withCloneBrainPinLock';

/**
 * .what = how a dispatch meets the target clone's brain pin
 *   - `refuse-swap`: a brain swap is refused while a pin stands (every `clone say`)
 *   - `owner-moves-pin`: the caller already ruled on the pin, under its lock (a `clone
 *     brain set`, whose own rule refuses or moves the pin before it says the swap)
 */
export type CloneBrainPinGate = 'refuse-swap' | 'owner-moves-pin';

/**
 * .what = run a dispatch to a clone through its brain pin gate
 * .why = the one owner of the pin check on the say pipe. the gate is a required choice, so
 *   a new caller of the pipe cannot reach a pinned brain without a decision
 *
 * .note = a brain swap under `refuse-swap` runs the read and the dispatch under the pin
 *   lock, so a `set --pin` or an `unpin` cannot land between the check and the write
 * .note = a message that is no brain swap never reads the pin and never takes the lock
 */
export const withCloneBrainPinGate = async <T>(
  input: { clone: CloneOndisk; message: string; pinGate: CloneBrainPinGate },
  dispatch: () => Promise<T>,
): Promise<T> => {
  // the owner's set already ruled on the pin, under its own lock
  if (input.pinGate === 'owner-moves-pin') return dispatch();

  // a message that is no brain swap never meets the pin
  if (!isBrainCliModelCommand({ message: input.message })) return dispatch();

  // a pinned brain refuses every swap, whoever sends it; the TARGET's pin is read
  return withCloneBrainPinLock({ clone: input.clone }, async () => {
    const pin = getOneCloneBrainPin({ clone: input.clone });
    if (pin !== null)
      throw asCloneBrainPinRefusal({
        clone: input.clone,
        pin,
        message: input.message,
        via: { verb: 'say' },
      });
    return dispatch();
  });
};
