import type { IsoDuration, IsoTimeStamp } from 'iso-time';

/**
 * .what = how long a device code has left to live, never below zero
 * .why = the prompt counts down to the code's death, as the aws device page does
 */
export const asAwsSsoDeviceLeft = (input: {
  expiresAt: IsoTimeStamp;
  until: IsoTimeStamp;
}): IsoDuration => ({
  milliseconds: Math.max(
    0,
    Date.parse(input.expiresAt) - Date.parse(input.until),
  ),
});
