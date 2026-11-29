import { asIsoTimeStamp, type IsoTimeStamp } from 'iso-time';

/**
 * .what = the instant of a count of epoch seconds, or null where the count is not one
 * .why = the ledger and marker readers are lenses over bytes a hand can edit: a count past the
 *   range of a Date must read as absent, never throw a raw RangeError mid-read
 *
 * .note = a Date spans ±8.64e15 ms, so ±8.64e12 s
 */
export const asIsoTimeStampOfEpochSeconds = (input: {
  seconds: number | null;
}): IsoTimeStamp | null => {
  if (input.seconds === null || !Number.isFinite(input.seconds)) return null;
  if (Math.abs(input.seconds) > 8.64e12) return null;
  return asIsoTimeStamp(new Date(input.seconds * 1000));
};
