import { asIsoTimeStamp } from 'iso-time';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { MechLedgerEntry } from '@src/domain.objects/MechLedgerEntry';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { MechRecordLine } from './asMechRecordLines';
import type { MechTrip } from './asMechTripsOfLedger';
import { delMechQuarantineMarker } from './delMechQuarantineMarker';
import { genMechQuarantineMarker } from './genMechQuarantineMarker';
import { getAllMechQuarantineMarkers } from './getAllMechQuarantineMarkers';
import { getAllMechStrikeSincesOfDir } from './getAllMechStrikeSincesOfDir';

const NOW_S = 1764374400;

/**
 * .what = a priced line of one repo, under its ledger key
 */
const genLine = (input: { key: string }): MechRecordLine => ({
  key: input.key,
  author: 'repo=ehmpathy/role=mechanic',
  command: 'bash guard.sh',
  lineName: 'guard',
  safety: false,
  cpu: 40,
  wall: 100,
  breach: null,
});

/**
 * .what = a trip of one line: three cpu strikes in the last few minutes
 */
const genTrip = (input: { key: string }): MechTrip => ({
  line: genLine({ key: input.key }),
  strikes: [100, 200, 300].map((agoS) => ({
    entry: new MechLedgerEntry({
      mech: input.key,
      at: asIsoTimeStamp(new Date((NOW_S - agoS) * 1000)),
      event: 'onTool',
      exit: 0,
      cpu: 90,
      wall: 95,
      delegated: false,
      struck: false,
      load1: 0,
      cut: null,
    }),
    why: 'cpu',
  })),
  windowRuns: 40,
});

const KEY = 'ehmpathy.mechanic.guard';

describe('genMechQuarantineMarker', () => {
  given('[case1] a line trips, on a root with no marker', () => {
    const scene = useBeforeAll(async () => ({
      quarantineDir: genTempDir({ slug: 'mech-quarantine' }),
    }));

    when('[t0] the marker is found or written', () => {
      const outcome = useBeforeAll(async () =>
        genMechQuarantineMarker({
          quarantineDir: scene.quarantineDir,
          trip: genTrip({ key: KEY }),
          kind: 'hook',
          nowS: NOW_S,
        }),
      );

      then('it is new', () => {
        expect(outcome.isNew).toEqual(true);
      });

      then('the marker reads back with its receipt', () => {
        const markers = getAllMechQuarantineMarkers({
          quarantineDir: scene.quarantineDir,
        });
        expect(markers).toHaveLength(1);
        expect(markers[0]).toMatchObject({
          key: KEY,
          lineName: 'guard',
          kind: 'hook',
          safety: false,
          strikes: 3,
          breachRuns: 3,
          breachWindow: { seconds: 3600 },
          windowRuns: 40,
          trips: 1,
          trialRefused: false,
        });
      });
    });

    when('[t1] the same line trips again', () => {
      const outcome = useBeforeAll(async () => {
        const pathOfMarker = join(scene.quarantineDir, 'tools', `${KEY}.json`);
        const before = readFileSync(pathOfMarker, 'utf-8');
        const result = genMechQuarantineMarker({
          quarantineDir: scene.quarantineDir,
          trip: genTrip({ key: KEY }),
          kind: 'hook',
          nowS: NOW_S + 60,
        });
        return { result, before, after: readFileSync(pathOfMarker, 'utf-8') };
      });

      then('it is found, never rewritten (findsert)', () => {
        expect(outcome.result.isNew).toEqual(false);
        expect(outcome.after).toEqual(outcome.before);
      });
    });
  });

  given('[case2] a benched line is lifted plainly', () => {
    const scene = useBeforeAll(async () => {
      const quarantineDir = genTempDir({ slug: 'mech-quarantine' });
      genMechQuarantineMarker({
        quarantineDir,
        trip: genTrip({ key: KEY }),
        kind: 'hook',
        nowS: NOW_S,
      });
      delMechQuarantineMarker({
        quarantineDir,
        key: KEY,
        nowS: NOW_S + 10,
        releasedBy: { kind: 'plain' },
      });
      return { quarantineDir };
    });

    then('no marker is left', () => {
      expect(
        getAllMechQuarantineMarkers({ quarantineDir: scene.quarantineDir }),
      ).toEqual([]);
    });

    then('the strikes floor sits at the lift', () => {
      expect(
        getAllMechStrikeSincesOfDir({ quarantineDir: scene.quarantineDir }),
      ).toEqual({ [KEY]: NOW_S + 10 });
    });
  });

  given('[case3] a `.this` line is lifted, whose key starts with a dot', () => {
    const keyOfThis = '.this.any.guard';
    const scene = useBeforeAll(async () => {
      const quarantineDir = genTempDir({ slug: 'mech-quarantine' });
      genMechQuarantineMarker({
        quarantineDir,
        trip: genTrip({ key: keyOfThis }),
        kind: 'hook',
        nowS: NOW_S,
      });
      delMechQuarantineMarker({
        quarantineDir,
        key: keyOfThis,
        nowS: NOW_S + 10,
        releasedBy: { kind: 'plain' },
      });
      return { quarantineDir };
    });

    then('its strikes floor is read, so it cannot re-trip on paid runs', () => {
      expect(
        getAllMechStrikeSincesOfDir({ quarantineDir: scene.quarantineDir }),
      ).toEqual({ [keyOfThis]: NOW_S + 10 });
    });
  });

  given('[case4] a line lifted by trial', () => {
    const genSceneOfTrial = () => {
      const quarantineDir = genTempDir({ slug: 'mech-quarantine' });
      genMechQuarantineMarker({
        quarantineDir,
        trip: genTrip({ key: KEY }),
        kind: 'hook',
        nowS: NOW_S,
      });
      delMechQuarantineMarker({
        quarantineDir,
        key: KEY,
        nowS: NOW_S,
        releasedBy: { kind: 'trial', windowS: 3600 },
      });
      return { quarantineDir };
    };

    when('[t0] it trips again inside one window of the release', () => {
      const scene = useBeforeAll(async () => {
        const paths = genSceneOfTrial();
        genMechQuarantineMarker({
          quarantineDir: paths.quarantineDir,
          trip: genTrip({ key: KEY }),
          kind: 'hook',
          nowS: NOW_S + 600,
        });
        return paths;
      });

      then('the new marker refuses a second trial', () => {
        const [marker] = getAllMechQuarantineMarkers({
          quarantineDir: scene.quarantineDir,
        });
        expect(marker).toMatchObject({ trialRefused: true, trips: 2 });
      });
    });

    when('[t1] it trips again past the window', () => {
      const scene = useBeforeAll(async () => {
        const paths = genSceneOfTrial();
        genMechQuarantineMarker({
          quarantineDir: paths.quarantineDir,
          trip: genTrip({ key: KEY }),
          kind: 'hook',
          nowS: NOW_S + 7200,
        });
        return paths;
      });

      then('the new marker is a plain one', () => {
        const [marker] = getAllMechQuarantineMarkers({
          quarantineDir: scene.quarantineDir,
        });
        expect(marker).toMatchObject({ trialRefused: false, trips: 1 });
      });
    });
  });
});
