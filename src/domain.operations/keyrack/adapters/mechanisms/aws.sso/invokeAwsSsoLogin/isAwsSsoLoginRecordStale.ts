import type { IsoTimeStamp } from 'iso-time';

import { asAwsSsoLoginAgeMs } from './asAwsSsoLoginAgeMs';

/**
 * .what = decide whether an in-flight record is too old for its pid to be trusted
 * .why = past this age the poller it names is no longer ours to watch; a pid that still answers
 *        may be a recycled one
 */
export const isAwsSsoLoginRecordStale = (input: {
  startedAt: IsoTimeStamp;
  until: IsoTimeStamp;
  staleMs: number;
}): boolean => asAwsSsoLoginAgeMs(input) > input.staleMs;
