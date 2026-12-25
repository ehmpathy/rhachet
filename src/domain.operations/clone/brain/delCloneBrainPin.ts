import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';
import { delFileSync } from '@src/infra/filesystem/delFileSync';

import { getCloneBrainPinPath } from './getCloneBrainPinPath';

/**
 * .what = remove one clone's brain pin; a no-op when none is set
 * .why = `unpin` lifts the pin, and a failed `set --pin` rolls back the pin it wrote.
 *   both must converge on "no pin" from any start, so the delete is idempotent
 * .note = a raw writer: call it only inside `withCloneBrainPinLock`. a caller that lifts a
 *   pin reaches for `delCloneBrainPinUnderLock`, which takes the lock itself
 */
export const delCloneBrainPin = (input: { clone: CloneOndisk }): void =>
  delFileSync({ path: getCloneBrainPinPath({ clone: input.clone }) });
