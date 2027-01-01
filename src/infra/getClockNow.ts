import { asIsoTimeStamp, type IsoTimeStamp } from 'iso-time';

/**
 * .what = the current moment, read from `Date.now`
 * .why = a wait that spans a minute or more must be testable without a real minute of wait; a test
 *        moves `Date.now`, which iso-time's `now()` never reads (it reads `new Date()`)
 */
export const getClockNow = (): IsoTimeStamp =>
  asIsoTimeStamp(new Date(Date.now()));
