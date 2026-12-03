import { ConstraintError } from 'helpful-errors';

import { asBrainAuthSetHint } from './asBrainAuthSetHint';
import { asBrainAuthKeyrackOwnerFlag } from './slot/asBrainAuthKeyrackOwnerFlag';

/**
 * .what = the refusal for an account the keyrack does not hold
 * .why = `get --account` and `use` both refuse an absent slot; one constructor names the accounts
 *   parked and the set that adds this one, the same way in both
 * .note = `held: null` means the owner has no keyrack at all, so the fix is its init, then the set (D9)
 */
export const asBrainAuthSlotAbsentError = (input: {
  email: string;
  owner: string | null;
  held: string[] | null;
}) =>
  input.held === null
    ? new ConstraintError(
        `no keyrack for this owner, so no account is parked`,
        {
          owner: input.owner ?? 'default',
          hint: `rhx keyrack init${asBrainAuthKeyrackOwnerFlag(input)}, then ${asBrainAuthSetHint({ email: input.email })}`,
        },
      )
    : new ConstraintError(`no parked account for ${input.email}`, {
        held: input.held,
        hint: asBrainAuthSetHint({ email: input.email }),
      });
