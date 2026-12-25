import { ConstraintError } from 'helpful-errors';

import type { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';
import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';

import { asCloneAddressCanonical } from '../asCloneAddressCanonical';
import { asCloneAddressHuman } from '../asCloneAddressHuman';
import { asCloneBrainPinByHuman } from './asCloneBrainPinByHuman';

/**
 * .what = the one command that clears a refusal, per the verb that was refused
 * .why = a refused `say` must lift the pin first; a refused `set` re-pins in one step
 *   with `--pin` (a move to another choice, or a keep of the same one), which never
 *   leaves the seat unprotected between two commands
 * .note = the hint is addressed to the pin's owner by name, and tells a route inside the
 *   seat to leave it: the reader of a refusal is often the pinned seat's own brain, which
 *   acts on the commands its tool output names
 */
const asRefusalHint = (input: {
  addressCanonical: string;
  pinBy: string;
  via: { verb: 'say' } | { verb: 'set'; choice: string };
}): string =>
  input.via.verb === 'set'
    ? `only the pin's owner (${input.pinBy}) moves it, never a route inside the seat: rhx clone brain set '${input.via.choice}' --pin --clone ${input.addressCanonical}`
    : `only the pin's owner (${input.pinBy}) lifts it, never a route inside the seat: rhx clone brain unpin --clone ${input.addressCanonical}`;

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
 * .note = the header shows the human address; the hint's command carries the canonical one,
 *   so it resolves to exactly one clone
 * .note = the hint names the owner as a human reads it (a slugless owner by its short
 *   serial); `pin.by` keeps the full record, for a machine that parses it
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
        pinBy: asCloneBrainPinByHuman({ by: input.pin.by }),
        via: input.via,
      }),
    },
  );
