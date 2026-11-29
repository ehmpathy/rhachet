import type { IsoTimeStampRange } from 'iso-time';

import type { MechLedgerEntry } from '@src/domain.objects/MechLedgerEntry';

/**
 * .what = whether a ledger entry's instant falls within a range, ends included
 * .why = the ledger reader drops each entry outside its window
 *
 * .note = compared as instants: a stamp with millis and one without sort apart as text
 */
export const isMechLedgerEntryOfRange = (input: {
  entry: MechLedgerEntry;
  range: IsoTimeStampRange;
}): boolean => {
  const at = Date.parse(input.entry.at);
  return (
    at >= Date.parse(input.range.since) && at <= Date.parse(input.range.until)
  );
};
