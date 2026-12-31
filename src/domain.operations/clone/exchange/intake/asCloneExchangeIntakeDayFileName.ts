import { asIsoDateStamp, type IsoTimeStamp } from 'iso-time';

/**
 * .what = the day file a point in time names, by its UTC day; the intake passes the capture's start, so a
 *   record lands in the file of its arrival, never the day of its turn
 * .why = one file per day lets a prune drop whole days, and lets a reader skip days a cursor passed; a
 *   cursor walks the files in name order, so a record read late must land in a file that sorts after the
 *   ones the cursor has passed
 */
export const asCloneExchangeIntakeDayFileName = (input: {
  at: IsoTimeStamp;
}): string => `${asIsoDateStamp(input.at)}.jsonl`;
