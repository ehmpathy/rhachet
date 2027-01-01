import type { IsoTimeStamp } from 'iso-time';

import { asAwsSsoDeviceLastGoodAt } from './asAwsSsoDeviceLastGoodAt';

/**
 * .what = decide whether a re-run comes at or past the code's last good minute
 * .why = past it, too little of the code's life is left for one more re-run to redeem it, so an
 *        unapproved code is replaced at once rather than shown again
 */
export const isAwsSsoDeviceLastGoodPassed = (input: {
  expiresAt: IsoTimeStamp;
  until: IsoTimeStamp;
}): boolean =>
  new Date(input.until).getTime() >=
  new Date(asAwsSsoDeviceLastGoodAt({ expiresAt: input.expiresAt })).getTime();
