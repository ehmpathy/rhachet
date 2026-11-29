import { DomainLiteral } from 'domain-objects';
import type { IsoDuration, IsoTimeStamp } from 'iso-time';

/**
 * .what = the quarantine marker of one priced line: the fact that the line was benched
 * .why = the dispatcher skips a line whose marker is present (a safety line excepted); the
 *   `roles mech quarantine` verbs read it, and `del` lifts it
 *
 * .note = `key` is the marker's file name, `<repo>.<role>.<line>`, the same key as the ledger's
 * .note = `strikes` is the count of over-line runs the trip read; `windowRuns` and `sharePct` are
 *   null on a marker the share gate did not write
 * .note = `trialRefused` marks a re-trip inside one window of a release by trial: a trial cannot
 *   lift it again, a plain `del` can
 * .note = `at` is null where the marker names no instant
 */
export interface MechQuarantineMarker {
  key: string;
  lineName: string;
  kind: string;
  safety: boolean;
  strikes: number;
  breachRuns: number | null;
  breachWindow: IsoDuration | null;
  windowRuns: number | null;
  sharePct: number | null;
  trips: number;
  trialRefused: boolean;
  at: IsoTimeStamp | null;
}

export class MechQuarantineMarker
  extends DomainLiteral<MechQuarantineMarker>
  implements MechQuarantineMarker {}
