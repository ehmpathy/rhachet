import type { IsoTimeStamp } from 'iso-time';

import { isAwsSsoDeviceLastGoodPassed } from './isAwsSsoDeviceLastGoodPassed';

/**
 * .what = the result of a live reader whose bound passed before the approval
 * .why = the caller is told the code and its last good minute only while a re-run can still
 *        redeem it; past that minute, the re-run mints a fresh code, so neither is named
 */
export const asAwsSsoDeviceTimedOut = (input: {
  record: { expiresAt: IsoTimeStamp; userCode: string };
  lastGoodAt: IsoTimeStamp;
  until: IsoTimeStamp;
}): {
  status: 'timedout';
  lastGoodAt: IsoTimeStamp | null;
  userCode: string | null;
} => {
  const isLastGoodPassed = isAwsSsoDeviceLastGoodPassed({
    expiresAt: input.record.expiresAt,
    until: input.until,
  });
  if (isLastGoodPassed)
    return { status: 'timedout', lastGoodAt: null, userCode: null };
  return {
    status: 'timedout',
    lastGoodAt: input.lastGoodAt,
    userCode: input.record.userCode,
  };
};
