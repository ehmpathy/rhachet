import { asIsoTimeStamp, type IsoTimeStamp, subDuration } from 'iso-time';

import { AWS_SSO_DEVICE_LAST_GOOD_MARGIN } from './awsSsoLoginBounds';

/**
 * .what = the last good minute to re-run a device-code login: a margin before the code dies,
 *         floored to the minute
 * .why = a caller who re-runs at this minute redeems any approval made before it, so an approval
 *        made in time is never lost to a caller who does as told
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
  // floor on the instant, never on the text: any valid stamp shape yields the same minute
  const minuteMs = 60_000;
  const flooredMs = Math.floor(Date.parse(marginal) / minuteMs) * minuteMs;
  return asIsoTimeStamp(new Date(flooredMs));
};
