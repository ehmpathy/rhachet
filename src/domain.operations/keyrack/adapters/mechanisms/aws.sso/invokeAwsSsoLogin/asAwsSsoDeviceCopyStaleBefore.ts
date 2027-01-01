import { asIsoTimeStamp, type IsoTimeStamp, subDuration } from 'iso-time';

import { AWS_SSO_DEVICE_CLAIM_STALE_MS } from './awsSsoLoginBounds';

/**
 * .what = the moment before which a private copy of a slot file is a dead run's
 * .why = no live run keeps a copy (moved aside, or written ahead) longer than it keeps a claim, so
 *        a copy older than the claim bound was left by a killed run, with a secret in it
 */
export const asAwsSsoDeviceCopyStaleBefore = (input: {
  until: IsoTimeStamp;
}): IsoTimeStamp =>
  asIsoTimeStamp(
    subDuration(input.until, { milliseconds: AWS_SSO_DEVICE_CLAIM_STALE_MS }),
  );
