import { type IsoDuration, type IsoTimeStamp, subDuration } from 'iso-time';

import { daoMechLedger } from '@src/access/daos/daoMechLedger';

/**
 * .what = the span a report is of, and how far back the ledger goes where that is short of it
 */
export interface MechReportSpan {
  since: IsoTimeStamp;
  until: IsoTimeStamp;
  span: IsoDuration;

  /** the first day the ledger has, `2026-12-29`, where it lacks, or may lack, an earlier part of the span; else null */
  shortFrom: string | null;
}

/**
 * .what = back from now by a span, and whether the ledger goes back that far
 * .why = the oldest files are dropped at its limit, so a reader could take a part for the whole
 *
 * .note = a ledger with no file at all is short of naught: that no invocation is on record is told instead
 */
export const getOneMechReportSpan = (input: {
  span: IsoDuration;
  now: IsoTimeStamp;
}): MechReportSpan => {
  const { span, now } = input;
  const since = subDuration(now, span);
  const [first] = daoMechLedger.parts.get.all();
  const sinceDay = since.slice(0, 10);

  // a day whose first part is gone is there in part alone
  const isInPart = !!first && first.n !== null && first.n > 1;
  const isShort =
    !!first && (first.day > sinceDay || (isInPart && first.day === sinceDay));
  return { since, until: now, span, shortFrom: isShort ? first.day : null };
};
