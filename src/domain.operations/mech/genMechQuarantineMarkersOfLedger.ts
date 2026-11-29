import { asIsoTimeStamp } from 'iso-time';

import { existsSync, readFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { asMechRecordLines } from './asMechRecordLines';
import {
  asMechTripGateOfLine,
  asMechTripsOfLedger,
  type MechTrip,
} from './asMechTripsOfLedger';
import { genMechQuarantineMarker } from './genMechQuarantineMarker';
import { getAllMechLedgerEntries } from './getAllMechLedgerEntries';
import { getAllMechQuarantineMarkers } from './getAllMechQuarantineMarkers';
import { getAllMechStrikeSincesOfDir } from './getAllMechStrikeSincesOfDir';
import { getOneMechLedgerDirOfRepo } from './getOneMechLedgerDirOfRepo';
import { getOneMechQuarantineDirOfRepo } from './getOneMechQuarantineDirOfRepo';
import { getOneMechRecordPathOfRepo } from './getOneMechRecordPathOfRepo';

/**
 * .what = bench each priced line whose runs in its window trip its gate, and name the new ones
 * .why = a hook over its line in a share of its runs costs every session it runs in; the stop is
 *   the one moment every session passes through, so the stop is where the trip is judged
 *
 * .note = findsert: a line already marked keeps its marker and is not named again, so each trip
 *   blocks one stop, never every stop after
 * .note = a safety line is marked too (the receipt), yet the dispatcher keeps it live
 * .note = no record, or no ledger, reads as no trip
 */
export const genMechQuarantineMarkersOfLedger = (input: {
  repoPath: string;
  configDir: string | null;
  ledgerDirOverride: string | null;
  quarantineDirOverride: string | null;
  nowS: number;
}): { quarantineDir: string; tripsNew: MechTrip[] } => {
  // the priced lines this seat's dispatcher reads
  const recordPath = getOneMechRecordPathOfRepo({
    repoPath: input.repoPath,
    configDir: input.configDir,
  });
  const lines = asMechRecordLines({
    recordText: existsSync(recordPath)
      ? readFileSync(recordPath, 'utf-8')
      : null,
  });
  const quarantineDir = getOneMechQuarantineDirOfRepo({
    repoPath: input.repoPath,
    quarantineDirOverride: input.quarantineDirOverride,
  });
  if (lines.length === 0) return { quarantineDir, tripsNew: [] };

  // the runs of the widest window any line declares, and what each line is already owed
  const windowS = Math.max(
    ...lines.map((line) => asMechTripGateOfLine({ line }).windowS),
  );
  const { entries } = getAllMechLedgerEntries({
    ledgerDir: getOneMechLedgerDirOfRepo({
      repoPath: input.repoPath,
      configDir: input.configDir,
      ledgerDirOverride: input.ledgerDirOverride,
    }),
    range: {
      since: asIsoTimeStamp(new Date((input.nowS - windowS) * 1000)),
      until: asIsoTimeStamp(new Date(input.nowS * 1000)),
    },
  });
  const trips = asMechTripsOfLedger({
    lines,
    entries,
    sinceByKey: getAllMechStrikeSincesOfDir({ quarantineDir }),
    keysBenched: new Set(
      getAllMechQuarantineMarkers({ quarantineDir }).map((one) => one.key),
    ),
    nowS: input.nowS,
    cores: cpus().length,
  });

  // the markers, findserted; only a new one is named
  const tripsNew = trips.filter(
    (trip) =>
      genMechQuarantineMarker({
        quarantineDir,
        trip,
        kind: 'hook',
        nowS: input.nowS,
      }).isNew,
  );
  return { quarantineDir, tripsNew };
};
