import type { MechLedgerEntry } from '@src/domain.objects/MechLedgerEntry';

import { asEpochSecondsOfIsoTimeStamp } from './asEpochSecondsOfIsoTimeStamp';
import type { MechRecordLine } from './asMechRecordLines';
import {
  asMechStrikeWhyOfEntry,
  type MechStrikeWhy,
} from './asMechStrikeWhyOfEntry';
import { asMechTripGateOfLine } from './asMechTripGateOfLine';

/**
 * .what = one line whose strikes in the window met the gate
 */
export interface MechTrip {
  line: MechRecordLine;
  strikes: Array<{ entry: MechLedgerEntry; why: MechStrikeWhy }>;
  windowRuns: number;
}

/**
 * .what = the lines whose runs in the window trip the gate
 * .why = the trip is a rate, never a tail: a line is benched only when its own cost is over its
 *   line in a share of its runs (case=6 [t2] [t3])
 *
 * .note = a run is an entry the line ran: no cut, or a timeout
 * .note = an entry at or before a line's `since` (its last lift) is never read, so a lift clears
 *   the strikes for good
 * .note = a line already benched is skipped; its marker stands
 */
export const asMechTripsOfLedger = (input: {
  lines: MechRecordLine[];
  entries: MechLedgerEntry[];
  sinceByKey: Record<string, number>;
  keysBenched: Set<string>;
  nowS: number;
  cores: number;
}): MechTrip[] =>
  input.lines.flatMap((line): MechTrip[] => {
    if (input.keysBenched.has(line.key)) return [];
    const gate = asMechTripGateOfLine({ line });
    const floorS = Math.max(
      input.nowS - gate.windowS,
      input.sinceByKey[line.key] ?? 0,
    );
    const runs = input.entries.filter(
      (entry) =>
        entry.mech === line.key &&
        (entry.cut === null || entry.cut === 'timeout') &&
        asEpochSecondsOfIsoTimeStamp({ at: entry.at }) > floorS,
    );
    const strikes = runs
      .map((entry) => ({
        entry,
        why: asMechStrikeWhyOfEntry({ entry, line, cores: input.cores }),
      }))
      .filter(
        (one) => one.why === 'cpu' || one.why === 'wall' || one.why === 'cut',
      );
    const isTrip =
      strikes.length >= gate.runs &&
      strikes.length * 100 >= gate.sharePct * runs.length;
    return isTrip ? [{ line, strikes, windowRuns: runs.length }] : [];
  });
