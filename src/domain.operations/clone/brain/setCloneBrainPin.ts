import type { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';
import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';
import { setFileAtomic } from '@src/infra/setFileAtomic';

import { asCloneBrainPinText } from './asCloneBrainPinText';
import { getCloneBrainPinPath } from './getCloneBrainPinPath';

/**
 * .what = write one clone's brain pin, atomically
 * .why = a `set --pin` and an `unpin` may race; the temp file + rename means a reader
 *   sees one whole pin or none, never half a record
 * .note = a raw writer: call it only inside `withCloneBrainPinLock`, as `setCloneBrainChoice`
 *   does, so the read the write depends on is never stale
 */
export const setCloneBrainPin = (input: {
  clone: CloneOndisk;
  pin: CloneBrainPin;
}): void =>
  setFileAtomic({
    path: getCloneBrainPinPath({ clone: input.clone }),
    content: asCloneBrainPinText({ pin: input.pin }),
  });
