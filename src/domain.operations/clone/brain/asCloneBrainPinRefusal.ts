import { ConstraintError } from 'helpful-errors';

import type { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';
import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';

import { asCloneAddressCanonical } from '../asCloneAddressCanonical';
import { asCloneAddressHuman } from '../asCloneAddressHuman';

/**
 * .what = the one command that clears a refusal, per the verb that was refused
 * .why = a refused `say` must lift the pin first; a refused `set` re-pins in one step
 *   with `--pin` (a move to another choice, or a keep of the same one), which never
 *   leaves the seat unprotected between two commands
 */
const asRefusalHint = (input: {
  addressCanonical: string;
  via: { verb: 'say' } | { verb: 'set'; choice: string };
}): string =>
  input.via.verb === 'set'
    ? `re-pin with the set, to move or keep it: rhx clone brain set '${input.via.choice}' --pin --clone ${input.addressCanonical}`
    : `lift the pin first: rhx clone brain unpin --clone ${input.addressCanonical}`;

/**
 * .what = the refused act, in the words the caller typed
 * .why = a `set` caller never typed the `/model` line rhachet would send, so the header
 *   names their own command; a `say` caller typed the message itself
 */
const asRefusedShown = (input: {
  message: string;
  via: { verb: 'say' } | { verb: 'set'; choice: string };
}): string =>
  input.via.verb === 'set'
    ? `rhx clone brain set '${input.via.choice}'`
    : `'${input.message}'`;

/**
 * .what = build the ConstraintError for a brain swap a pin refuses
 * .why = `clone say '/model …'` and `clone brain set` (no `--pin`) refuse the same way,
 *   so one owner keeps the header, the pin metadata, and the hint in lockstep
 *
 * .note = a ConstraintError, so exit 2: the caller must act on the pin first
 * .note = the header shows the human address; the hint, a machine channel, carries the
 *   canonical one, so the command resolves to exactly one clone
 */
export const asCloneBrainPinRefusal = (input: {
  clone: CloneOndisk;
  pin: CloneBrainPin;
  message: string;
  via: { verb: 'say' } | { verb: 'set'; choice: string };
}) =>
  new ConstraintError(
    `${asCloneAddressHuman(input.clone)} has its brain pinned to '${input.pin.choice}'; ${asRefusedShown({ message: input.message, via: input.via })} was refused`,
    {
      pin: {
        choice: input.pin.choice,
        // a plain string, so the declared type names no glossary brand (ts2742)
        since: `${input.pin.since}`,
        by: input.pin.by,
      },
      hint: asRefusalHint({
        addressCanonical: asCloneAddressCanonical(input.clone),
        via: input.via,
      }),
    },
  );
