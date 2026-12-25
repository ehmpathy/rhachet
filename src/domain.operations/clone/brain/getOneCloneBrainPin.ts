import { MalfunctionError } from 'helpful-errors';

import type { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';
import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';

import { asCloneAddressCanonical } from '../asCloneAddressCanonical';
import { getCloneBrainPinPath } from './getCloneBrainPinPath';
import { getOneCloneBrainPinRecord } from './getOneCloneBrainPinRecord';

/**
 * .what = read one clone's brain pin, or null when the clone is not pinned
 * .why = the say guard, `clone brain get|set`, and the restore all ask the same question —
 *   is this seat pinned, and to what — and none may read a corrupt pin as "not pinned"
 *
 * .note = an absent file → null. a corrupt record → MalfunctionError; the hint names the
 *   unpin that clears it, which tolerates the corrupt record by design
 */
export const getOneCloneBrainPin = (input: {
  clone: CloneOndisk;
}): CloneBrainPin | null => {
  const record = getOneCloneBrainPinRecord({ clone: input.clone });

  // no file is the one honest "not pinned"
  if (record.status === 'absent') return null;

  // a whole record is the pin
  if (record.status === 'pinned') return record.pin;

  // a corrupt pin fails loud, never reads as unpinned
  return MalfunctionError.throw(
    `clone brain.pin.json is corrupt: ${record.why}`,
    {
      pinPath: getCloneBrainPinPath({ clone: input.clone }),
      parsed: record.parsed,
      hint: `lift the pin to clear it: rhx clone brain unpin --clone ${asCloneAddressCanonical(input.clone)}`,
    },
  );
};
