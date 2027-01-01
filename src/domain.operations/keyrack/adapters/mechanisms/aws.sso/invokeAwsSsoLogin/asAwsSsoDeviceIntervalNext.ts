import { type IsoDurationShape, sumDurations } from 'iso-time';

import type { AwsSsoDeviceRedeemOutcome } from './asAwsSsoDeviceRedeemOutcome';

/**
 * .what = the interval to keep before the next ask, after an ask that did not redeem
 * .why = RFC 8628 §3.5: a slow down adds 5s to the interval, for this and every later ask;
 *        any other answer keeps the interval as it was
 */
export const asAwsSsoDeviceIntervalNext = (input: {
  interval: IsoDurationShape;
  outcome: AwsSsoDeviceRedeemOutcome;
}): IsoDurationShape =>
  input.outcome === 'slowed'
    ? sumDurations([input.interval, { seconds: 5 }], { as: 'seconds' })
    : input.interval;
