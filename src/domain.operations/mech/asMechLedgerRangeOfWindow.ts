import { asIsoTimeStamp, type IsoTimeStamp } from 'iso-time';

/**
 * .what = the ledger range of a trip window that ends now
 * .why = one owner of the window a trip reads, for the stop sweep and the unit judge alike
 *
 * .note = the range includes both ends (`isMechLedgerEntryOfRange`), so a run written at `nowS`
 *   falls within the window it is judged in
 */
export const asMechLedgerRangeOfWindow = (input: {
  nowS: number;
  windowS: number;
}): { since: IsoTimeStamp; until: IsoTimeStamp } => ({
  since: asIsoTimeStamp(new Date((input.nowS - input.windowS) * 1000)),
  until: asIsoTimeStamp(new Date(input.nowS * 1000)),
});
