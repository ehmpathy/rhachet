import { asIsoTimeStamp } from 'iso-time';

import { MechLedgerEntry } from '@src/domain.objects/MechLedgerEntry';

import { cpus } from 'node:os';
import { asMechLedgerEntriesOfEvent } from './asMechLedgerEntriesOfEvent';
import { asMechLedgerRangeOfWindow } from './asMechLedgerRangeOfWindow';
import { asMechTripGateOfLine } from './asMechTripGateOfLine';
import { asMechTripsOfLedger } from './asMechTripsOfLedger';
import type { MechUnitLine } from './asMechUnitLinesOfFiles';
import { genMechQuarantineMarker } from './genMechQuarantineMarker';
import { getAllMechLedgerEntries } from './getAllMechLedgerEntries';
import { getAllMechStrikeSincesOfDir } from './getAllMechStrikeSincesOfDir';
import { getOneFileTextOrNull } from './getOneFileTextOrNull';
import type { MechSystemctl } from './getOneMechSystemctl';
import { isMechLineBenched } from './isMechLineBenched';
import { isMechQuarantineMarkerPresent } from './isMechQuarantineMarkerPresent';
import { setMechLedgerEntry } from './setMechLedgerEntry';
import { setMechUnitBenched } from './setMechUnitBenched';

/**
 * .what = the one-minute load of this box, or -1 where unread
 * .note = it rides each entry, so a slow run on a busy box reads as such, as a hook's does
 */
const getOneLoad1OfHost = (): number => {
  const text = getOneFileTextOrNull({ path: '/proc/loadavg' });
  const first = text?.split(' ')[0] ?? '';
  return /^\d+(\.\d+)?$/.test(first) ? Number(first) : -1;
};

/**
 * .what = record one run of a unit, judge its line, and bench the unit where the line trips
 * .why = a unit has no stop hook to judge it at, so the run that ends is the moment: the same
 *   ledger, the same trip, and the same marker a hook meets, then its manager stops it
 *
 * .note = the trip reads every run of the line in its window from the ledger, never a strike
 *   file: one record of what ran, for hooks and units alike (F22)
 * .note = findsert: a marker present stays as it is, and the unit is benched again, idempotently
 * .note = `line.cpu` is the bound the run is read against: a poll passes the daemon's
 *   per-minute bound in its place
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
  context: { systemctl: MechSystemctl },
): { isBenched: boolean; isTripNew: boolean } => {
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
      load1: getOneLoad1OfHost(),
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
    lines: [input.line],
    entries: asMechLedgerEntriesOfEvent({ entries, event: input.event }),
    sinceByKey: getAllMechStrikeSincesOfDir({
      quarantineDir: input.quarantineDir,
    }),
    keysBenched: new Set(isMarked ? [input.line.key] : []),
    nowS: input.nowS,
    cores: cpus().length,
  });
  const isTripNew = trips.some(
    (trip) =>
      genMechQuarantineMarker({
        quarantineDir: input.quarantineDir,
        trip,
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
