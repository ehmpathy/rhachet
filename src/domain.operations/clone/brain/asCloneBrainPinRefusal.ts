import { ConstraintError } from 'helpful-errors';

import type { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';
import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';

import { asCloneAddressCanonical } from '../asCloneAddressCanonical';
import { asCloneAddressHuman } from '../asCloneAddressHuman';

/**
 * .what = build the ConstraintError for a brain swap a pin refuses
 * .why = `clone say '/model …'` and `clone brain set` (no `--pin`) refuse the same way,
 *   so one owner keeps the header, the pin metadata, and the lift hint in lockstep
 *
 * .note = a ConstraintError, so exit 2: the caller must lift the pin first
 * .note = the header shows the human address; the hint, a machine channel, carries the
 *   canonical one, so the lift command resolves to exactly one clone
 */
export const asCloneBrainPinRefusal = (input: {
  clone: CloneOndisk;
  pin: CloneBrainPin;
  message: string;
}) =>
  new ConstraintError(
    `${asCloneAddressHuman(input.clone)} has its brain pinned to '${input.pin.choice}'; '${input.message}' was refused`,
    {
      pin: {
        choice: input.pin.choice,
        // a plain string, so the declared type names no glossary brand (ts2742)
        since: `${input.pin.since}`,
        by: input.pin.by,
      },
      hint: `lift the pin first: rhx clone brain unpin --clone ${asCloneAddressCanonical(input.clone)}`,
    },
  );
