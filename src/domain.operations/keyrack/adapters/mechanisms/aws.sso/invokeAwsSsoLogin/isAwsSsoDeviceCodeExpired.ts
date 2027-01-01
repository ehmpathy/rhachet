import type { IsoTimeStamp } from 'iso-time';

/**
 * .what = decide whether a device code has reached its expiry
 * .why = a dead code is judged by the clock, with no ask of aws; its record is dropped and a
 *        fresh code follows
 */
export const isAwsSsoDeviceCodeExpired = (input: {
  expiresAt: IsoTimeStamp;
  until: IsoTimeStamp;
}): boolean =>
  new Date(input.until).getTime() >= new Date(input.expiresAt).getTime();
