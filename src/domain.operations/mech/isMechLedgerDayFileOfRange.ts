import { asIsoDateStamp, type IsoTimeStampRange } from 'iso-time';

const DAY_FILE = /^(\d{4}-\d{2}-\d{2})\.jsonl$/;

/**
 * .what = whether a ledger file name is a day file whose utc day the range spans
 * .why = the ledger reader opens only the day files of its window
 *
 * .note = an IsoTimeStamp is utc (`…Z`), so its date part is the utc day the dispatcher names
 */
export const isMechLedgerDayFileOfRange = (input: {
  name: string;
  range: IsoTimeStampRange;
}): boolean => {
  const day = DAY_FILE.exec(input.name)?.[1];
  if (!day) return false;
  const daySince = asIsoDateStamp(input.range.since.slice(0, 10));
  const dayUntil = asIsoDateStamp(input.range.until.slice(0, 10));
  return day >= daySince && day <= dayUntil;
};
