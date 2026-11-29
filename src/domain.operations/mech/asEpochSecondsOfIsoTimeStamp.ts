import type { IsoTimeStamp } from 'iso-time';

/**
 * .what = the count of epoch seconds of an instant, fractions kept
 * .why = the ledger and the marker persist time as epoch seconds; the forward twin of
 *   asIsoTimeStampOfEpochSeconds, so each site reads the unit by name
 */
export const asEpochSecondsOfIsoTimeStamp = (input: {
  at: IsoTimeStamp | string;
}): number => Date.parse(input.at) / 1000;
