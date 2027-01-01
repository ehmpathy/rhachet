import { UnexpectedCodePathError } from 'helpful-errors';

import type { AwsSsoDeviceRedeemOutcome } from './asAwsSsoDeviceRedeemOutcome';

/**
 * .what = what becomes of a redeem claim, per answer of aws: dropped with its secret, or returned
 *         to the slot so the same code shows on the next run
 * .why = the secret-lifetime rule of [i003] lives in one place: a new outcome cannot compile until
 *        it names its disposition, so no branch can forget to let its claim go
 *
 * .note = `approved` and an answer this does not know are dispositions too: an approval is used
 *         either way, and an unknown answer leaves the code to live, since aws may still redeem it
 */
export const asAwsSsoDeviceRedeemDisposition = (input: {
  outcome: AwsSsoDeviceRedeemOutcome | 'approved' | 'unknown';
}): 'drop' | 'return' => {
  switch (input.outcome) {
    // the code can be redeemed later, or is already: keep or spend it
    case 'unapproved':
    case 'slowed':
    case 'unreachable':
    case 'untrusted':
    case 'unknown':
      return 'return';

    // the code is used, or no re-run of it could succeed: its secret goes
    case 'approved':
    case 'expired':
    case 'declined':
    case 'unregistered':
    case 'forgotten':
    case 'scope-refused':
    case 'request-refused':
      return 'drop';

    default: {
      const unknown: never = input.outcome;
      throw new UnexpectedCodePathError('a redeem outcome has no disposition', {
        outcome: unknown,
      });
    }
  }
};
