import type { AwsSsoDevicePriorEndedCause } from './asAwsSsoDevicePriorEndedLine';
import type { AwsSsoDeviceRedeemOutcome } from './asAwsSsoDeviceRedeemOutcome';

/**
 * .what = the cause a redeem outcome ended the login by, or null when the code lives on
 * .why = an ended code is dropped, with its secret, and a fresh one follows; an unapproved or
 *        slowed code lives on, and an unreachable aws leaves it for the next re-run
 */
export const asAwsSsoDevicePriorEndedCause = (input: {
  outcome: AwsSsoDeviceRedeemOutcome;
}): AwsSsoDevicePriorEndedCause | null => {
  if (input.outcome === 'expired') return 'expired';
  if (input.outcome === 'declined') return 'declined';
  if (input.outcome === 'unregistered') return 'unregistered';
  if (input.outcome === 'forgotten') return 'forgotten';
  return null;
};
