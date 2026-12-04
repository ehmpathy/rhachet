import { HelpfulError } from 'helpful-errors';

/**
 * .what = the code a vault stamps on an unlock that halted for a human approval
 * .why = a caller that repeats its own command once the human approves must tell this halt from
 *        any other lock; a code, not a message match, is the contract
 */
export const KEYRACK_UNLOCK_AWAITS_APPROVAL = 'KEYRACK_UNLOCK_AWAITS_APPROVAL';

/**
 * .what = whether an unlock's fault is the halt that waits on a human approval
 * .why = only a key halted for an approval is fixed by a re-run of the caller's command; a key
 *        locked for any other cause (a yubikey, a passphrase) keeps its own fix
 */
export const isKeyrackUnlockAwaitsApproval = (input: {
  cause: unknown;
}): boolean =>
  input.cause instanceof HelpfulError &&
  input.cause.code?.slug === KEYRACK_UNLOCK_AWAITS_APPROVAL;
