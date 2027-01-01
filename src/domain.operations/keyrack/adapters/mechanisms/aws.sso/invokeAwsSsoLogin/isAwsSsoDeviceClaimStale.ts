import type { IsoTimeStamp } from 'iso-time';

import { asAwsSsoLoginAgeMs } from './asAwsSsoLoginAgeMs';
import { AWS_SSO_DEVICE_CLAIM_STALE_MS } from './awsSsoLoginBounds';
import { isAwsSsoLoginClaimStale } from './isAwsSsoLoginClaimStale';

/**
 * .what = decide whether a claim on the device-login slot has outlived any owner it could have
 * .why = a claim whose owner died (a killed run) would block the slot forever; past the bound it
 *        is removed, and a redeem claim, which has the secret in it, never outlives that bound
 *
 * .note = a claim whose moment cannot be read (it vanished between the list and the stat) is
 *         treated as stale: the next pass reads the slot afresh
 */
export const isAwsSsoDeviceClaimStale = (input: {
  claimedAt: IsoTimeStamp | null;
  until: IsoTimeStamp;
}): boolean =>
  input.claimedAt === null ||
  isAwsSsoLoginClaimStale({
    ageMs: asAwsSsoLoginAgeMs({
      startedAt: input.claimedAt,
      until: input.until,
    }),
    staleMs: AWS_SSO_DEVICE_CLAIM_STALE_MS,
  });
