import type { IsoTimeStamp } from 'iso-time';

import { asAwsSsoLoginAgeMs } from './asAwsSsoLoginAgeMs';
import { AWS_SSO_DEVICE_CLAIM_STALE_MS } from './awsSsoLoginBounds';

/**
 * .what = the line a run shows while it waits out a peer's claim on the slot
 * .why = a killed run leaves a claim that stands until it goes stale; a wait of up to a minute with
 *        no line reads as a hang (rule.require.status-feedback)
 *
 * .note = the seconds named are the most the wait can last: the claim is cleared once stale, and a
 *         live peer may let it go sooner
 */
export const asAwsSsoDeviceClaimWaitLine = (input: {
  kind: 'start' | 'redeem';
  claimedAt: IsoTimeStamp;
  until: IsoTimeStamp;
  indent: string;
}): string => {
  const ageMs = asAwsSsoLoginAgeMs({
    startedAt: input.claimedAt,
    until: input.until,
  });
  const seconds = Math.max(
    1,
    Math.ceil((AWS_SSO_DEVICE_CLAIM_STALE_MS - ageMs) / 1000),
  );
  const what = input.kind === 'start' ? 'start a login' : 'redeem its code';
  return `${input.indent}├─ ⏳ waits on a peer's claim to ${what}, ${seconds}s left at most`;
};
