import type { MechLedgerEntry } from '@src/domain.objects/MechLedgerEntry';

import type { MechRecordLine } from './asMechRecordLines';

/**
 * .what = the gate a line trips at: `runs` strikes in `windowS`, and a share of the window's runs
 * .note = the nheuron defaults (#860): 3 strikes in 1h, at 5% of the runs or more. the noise tails
 *   it measured sat at 0.4-1.9%; the hooks truly over, at 7% and above
 * .note = `runs` and `windowS` are the stock gate; a line's declared `breach:` overrides both
 */
export const MECH_TRIP_GATE = { runs: 3, windowS: 3600, sharePct: 5 };

/**
 * .what = the gate one line trips at: its declared breach, else the stock gate
 */
export const asMechTripGateOfLine = (input: {
  line: MechRecordLine;
}): { runs: number; windowS: number; sharePct: number } => ({
  runs: input.line.breach?.runs ?? MECH_TRIP_GATE.runs,
  windowS: input.line.breach?.windowS ?? MECH_TRIP_GATE.windowS,
  sharePct: MECH_TRIP_GATE.sharePct,
});

/**
 * .what = why one run struck, or why it was excused
 */
export type MechStrikeWhy =
  | 'cpu'
  | 'wall'
  | 'cut'
  | 'cpu-loaded'
  | 'wall-loaded'
  | 'wall-waited'
  | null;

/**
 * .what = one line whose strikes in the window met the gate
 */
export interface MechTrip {
  line: MechRecordLine;
  strikes: Array<{ entry: MechLedgerEntry; why: MechStrikeWhy }>;
  windowRuns: number;
}

/**
 * .what = why one run of a line struck its line, or why it was excused, or null where it is under
 * .why = a busy box slows every hook; only a hook's own cost is a strike (case=6 [t1])
 *
 * .note = a cpu over the line while load1 is past the cores is `cpu-loaded`: no strike
 * .note = a wall over the line strikes past 5 times the line at any load; under that, a wall of 2
 *   times its cpu or more is `wall-waited` (the scheduler delayed it), and a box past its cores is
 *   `wall-loaded`; neither strikes
 * .note = a timeout is `cut`, a strike
 */
export const asMechStrikeWhyOfEntry = (input: {
  entry: MechLedgerEntry;
  line: MechRecordLine;
  cores: number;
}): MechStrikeWhy => {
  const { entry, line } = input;
  const isLoaded = input.cores > 0 && entry.load1 >= input.cores;
  if (entry.cut === 'timeout') return 'cut';
  if (line.cpu !== null && entry.cpu >= 0 && entry.cpu > line.cpu)
    return isLoaded ? 'cpu-loaded' : 'cpu';
  if (line.wall === null || entry.wall < 0 || entry.wall <= line.wall)
    return null;
  if (entry.wall > 5 * line.wall) return 'wall';
  if (entry.cpu >= 0 && entry.wall >= 2 * Math.max(entry.cpu, 1))
    return 'wall-waited';
  return isLoaded ? 'wall-loaded' : 'wall';
};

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
        Date.parse(entry.at) / 1000 > floorS,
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
