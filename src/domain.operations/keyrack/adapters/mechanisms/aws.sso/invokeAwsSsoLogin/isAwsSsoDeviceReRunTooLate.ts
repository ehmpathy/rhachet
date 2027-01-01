import type { IsoTimeStamp } from 'iso-time';

import { isAwsSsoDeviceLastGoodPassed } from './isAwsSsoDeviceLastGoodPassed';

/**
 * .what = decide whether an unapproved code has too little life left for the re-run that asked
 * .why = a re-run that comes past the last good minute is replaced at once with a fresh code, since
 *        the human could not approve it in time for another re-run
 *
 * .note = a live reader asks each interval until the code expires, so it needs no margin: it is
 *         never too late
 */
export const isAwsSsoDeviceReRunTooLate = (input: {
  isLiveReader: boolean;
  expiresAt: IsoTimeStamp;
  until: IsoTimeStamp;
}): boolean => {
  if (input.isLiveReader) return false;
  return isAwsSsoDeviceLastGoodPassed({
    expiresAt: input.expiresAt,
    until: input.until,
  });
};
