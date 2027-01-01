import { addDuration, type IsoDuration, type IsoTimeStamp } from 'iso-time';

/**
 * .what = decide whether a live reader has waited as long as its bound allows
 * .why = a live reader waits in-process for the approval, but never past its bound; past it, the
 *        record stays, so a re-run may still redeem
 */
export const isAwsSsoDeviceWaitBoundPassed = (input: {
  since: IsoTimeStamp;
  until: IsoTimeStamp;
  timeout: IsoDuration;
}): boolean =>
  new Date(input.until).getTime() >=
  new Date(addDuration(input.since, input.timeout)).getTime();
