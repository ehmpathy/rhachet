import { type IsoDuration, type IsoTimeStamp, subDuration } from 'iso-time';

import { daoMechLedger } from '@src/access/daos/daoMechLedger';

/**
 * .what = the span a report is of, and how far back the ledger goes where that is short of it
 */
export interface MechReportSpan {
  since: IsoTimeStamp;
  until: IsoTimeStamp;
  span: IsoDuration;

  /** the first day the ledger has, `2026-12-29`, where it lacks an earlier part of the span; else null */
  shortFrom: string | null;
}

/**
 * .what = back from now by a span, and whether the ledger goes back that far
 * .why = the oldest files are dropped at its cap, so a reader could take a part for the whole
 *
 * .note = a ledger with no file at all is short of naught: that no invocation is on record is told instead
 */
export const getOneMechReportSpan = (input: {
  span: IsoDuration;
  now: IsoTimeStamp;
}): MechReportSpan => {
  const { span, now } = input;
  const since = subDuration(now, span);
  const first = daoMechLedger.parts.get.all()[0]?.day ?? null;
  return {
    since,
    until: now,
    span,
    shortFrom: first !== null && first > since.slice(0, 10) ? first : null,
  };
};
