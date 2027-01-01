import { asIsoTimeStamp, type IsoTimeStamp, subDuration } from 'iso-time';

import { AWS_SSO_DEVICE_LAST_GOOD_MARGIN } from './awsSsoLoginBounds';

/**
 * .what = the last good minute to re-run a device-code login: a margin before the code dies,
 *         floored to the minute
 * .why = a caller who re-runs at this minute redeems any approval made before it, so an approval
 *        made in time is never lost to a caller who does as told (seed S2)
 *
 * .note = floored, never rounded: the output names a whole minute, and a rounded one could land
 *         inside the margin
 */
export const asAwsSsoDeviceLastGoodAt = (input: {
  expiresAt: IsoTimeStamp;
}): IsoTimeStamp => {
  const marginal = subDuration(
    input.expiresAt,
    AWS_SSO_DEVICE_LAST_GOOD_MARGIN,
  );
  return asIsoTimeStamp(`${marginal.slice(0, 16)}:00Z`);
};
