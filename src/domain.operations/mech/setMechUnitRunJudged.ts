import { asIsoTimeStamp } from 'iso-time';

import { MechLedgerEntry } from '@src/domain.objects/MechLedgerEntry';

import { cpus, loadavg } from 'node:os';
import { asMechLedgerEntriesOfEvent } from './asMechLedgerEntriesOfEvent';
import { asMechLedgerRangeOfWindow } from './asMechLedgerRangeOfWindow';
import { asMechTripGateOfLine } from './asMechTripGateOfLine';
import { asMechTripsOfLedger } from './asMechTripsOfLedger';
import { asMechUnitLineOfEventBound } from './asMechUnitLineOfEventBound';
import type { MechUnitLine } from './asMechUnitLinesOfFiles';
import { genMechQuarantineMarker } from './genMechQuarantineMarker';
import { getAllMechLedgerEntries } from './getAllMechLedgerEntries';
import { getAllMechStrikeSincesOfDir } from './getAllMechStrikeSincesOfDir';
import type { MechSystemctl } from './getOneMechSystemctl';
import { isMechLineBenched } from './isMechLineBenched';
import { isMechQuarantineMarkerPresent } from './isMechQuarantineMarkerPresent';
import { setMechLedgerEntry } from './setMechLedgerEntry';
import { setMechUnitBenched } from './setMechUnitBenched';

/**
 * .what = the one-minute load and the core count of this box
 * .note = the load rides each entry, so a slow run on a busy box reads as such, as a hook's does;
 *   a caller may pass its own, so a judge reads the same on every host
 */
export const getOneMechHostLoad = (): { load1: number; cores: number } => ({
  load1: loadavg()[0] ?? -1,
  cores: cpus().length,
});

/**
 * .what = record one run of a unit, judge its line, and bench the unit where the line trips
 * .why = a unit has no stop hook to judge it at, so the run that ends is the moment: the same
 *   ledger, the same trip, and the same marker a hook meets, then its manager stops it
 *
 * .note = the trip reads every run of the line in its window from the ledger, never a strike
 *   file: one record of what ran, for hooks and units alike (F22)
 * .note = findsert: a marker present stays as it is, and the unit is benched again, idempotently
 * .note = the caller passes the line as declared; the trip reads it through
 *   `asMechUnitLineOfEventBound` (a poll against the per-minute bound), and the marker receipt
 *   records the line as declared
 * .note = the trip reads only the entries of this run's event: a stop's cpu is a total, a poll's
 *   is a rate, and one bound judges one of the two
 */
export const setMechUnitRunJudged = (
  input: {
    line: MechUnitLine;
    run: { cpu: number; wall: number; exit: number; isTimeout: boolean };
    event: 'unit.stop' | 'unit.poll';
    ledgerDir: string;
    quarantineDir: string;
    isNoBlock: boolean;
    nowS: number;
  },
  context: {
    systemctl: MechSystemctl;
    getHostLoad?: typeof getOneMechHostLoad;
  },
): { isBenched: boolean; isTripNew: boolean } => {
  // the host's load, read once for the entry and the trip alike
  const host = (context.getHostLoad ?? getOneMechHostLoad)();

  // the run, into the ledger
  setMechLedgerEntry({
    ledgerDir: input.ledgerDir,
    entry: new MechLedgerEntry({
      mech: input.line.key,
      at: asIsoTimeStamp(new Date(input.nowS * 1000)),
      event: input.event,
      exit: input.run.exit,
      cpu: input.run.cpu,
      wall: input.run.wall,
      delegated: false,
      struck: false,
      load1: host.load1,
      cut: input.run.isTimeout ? 'timeout' : null,
    }),
  });

  // the line's runs of this event in its window, then its trip
  const { windowS } = asMechTripGateOfLine({ line: input.line });
  const { entries } = getAllMechLedgerEntries({
    ledgerDir: input.ledgerDir,
    range: asMechLedgerRangeOfWindow({ nowS: input.nowS, windowS }),
  });
  const isMarked = isMechQuarantineMarkerPresent({
    quarantineDir: input.quarantineDir,
    key: input.line.key,
  });
  const trips = asMechTripsOfLedger({
    lines: [
      asMechUnitLineOfEventBound({ line: input.line, event: input.event }),
    ],
    entries: asMechLedgerEntriesOfEvent({ entries, event: input.event }),
    sinceByKey: getAllMechStrikeSincesOfDir({
      quarantineDir: input.quarantineDir,
    }),
    keysBenched: new Set(isMarked ? [input.line.key] : []),
    nowS: input.nowS,
    cores: host.cores,
  });
  const isTripNew = trips.some(
    (trip) =>
      genMechQuarantineMarker({
        quarantineDir: input.quarantineDir,
        trip: { ...trip, line: input.line },
        kind: input.line.kind,
        nowS: input.nowS,
      }).isNew,
  );

  // a marker stands: its manager stops the unit; a safety line stays live, as a safety hook does
  const isBenched = isMechLineBenched({
    line: input.line,
    quarantineDir: input.quarantineDir,
  });
  if (isBenched)
    setMechUnitBenched(
      { line: input.line, isNoBlock: input.isNoBlock },
      context,
    );
  return { isBenched, isTripNew };
};
