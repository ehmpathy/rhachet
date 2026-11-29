import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { MechQuarantineMarker } from '@src/domain.objects/MechQuarantineMarker';

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { asMechQuarantinePaths } from './asMechQuarantinePaths';
import type { MechTrialOutcome } from './getOneMechTrialOutcome';
import { setMechQuarantineLifted } from './setMechQuarantineLifted';

const KEY = 'test.tester.guard';

/**
 * .what = a marker of one line, with overrides
 */
const genMarker = (
  input: Partial<MechQuarantineMarker> = {},
): MechQuarantineMarker =>
  new MechQuarantineMarker({
    key: KEY,
    lineName: 'guard',
    kind: 'hook',
    safety: false,
    strikes: 3,
    breachRuns: 3,
    breachWindow: null,
    windowRuns: null,
    sharePct: null,
    trips: 1,
    trialRefused: false,
    at: null,
    ...input,
  });

/**
 * .what = a quarantine dir with the marker file of KEY on disk
 */
const genScene = (): { quarantineDir: string; markerPath: string } => {
  const quarantineDir = genTempDir({ slug: 'mech-lift' });
  const { markerPath } = asMechQuarantinePaths({ quarantineDir, key: KEY });
  mkdirSync(dirname(markerPath), { recursive: true });
  writeFileSync(markerPath, '{}\n');
  return { quarantineDir, markerPath };
};

const LINE = {
  key: KEY,
  author: 'repo=test/role=tester',
  command: 'true',
  lineName: 'guard',
  safety: false,
  cpu: 100,
  wall: 200,
  breach: null,
}; /**
 * .what = a trial outcome of one run, over or under
 */
const genTrial = (input: { isOver: boolean }) => (): MechTrialOutcome => ({
  baseline: { runs: 5, cpu: 1, wall: 1 },
  runs: [{ cpu: 1, wall: 1, over: input.isOver ? 'cpu' : null }],
});

describe('setMechQuarantineLifted', () => {
  given(
    '[case1] a marker that re-tripped in one window of a release by trial',
    () => {
      const scene = useBeforeAll(async () => genScene());

      when('[t0] a lift by trial is asked', () => {
        const outcome = useBeforeAll(async () =>
          setMechQuarantineLifted(
            {
              quarantineDir: scene.quarantineDir,
              marker: genMarker({ trialRefused: true }),
              line: LINE,
              how: {
                kind: 'trial',
                runs: 3,
                payloadPath: '/dev/null',
                repoPath: '/',
              },
              nowS: 1_800_000_000,
            },
            { getTrialOutcome: genTrial({ isOver: false }) },
          ),
        );

        then('it is refused, and the marker stays', () => {
          expect(outcome).toEqual({
            kind: 'refused',
            refusal: { reason: 'trial-refused' },
            trial: null,
          });
          expect(existsSync(scene.markerPath)).toBe(true);
        });
      });
    },
  );

  given('[case2] a trial of fewer runs than the breach', () => {
    const scene = useBeforeAll(async () => genScene());

    then('it is refused with the breach, and the marker stays', () => {
      const outcome = setMechQuarantineLifted(
        {
          quarantineDir: scene.quarantineDir,
          marker: genMarker({ breachRuns: 5 }),
          line: LINE,
          how: {
            kind: 'trial',
            runs: 2,
            payloadPath: '/dev/null',
            repoPath: '/',
          },
          nowS: 1_800_000_000,
        },
        { getTrialOutcome: genTrial({ isOver: false }) },
      );
      expect(outcome.kind).toEqual('refused');
      expect(outcome.kind === 'refused' && outcome.refusal).toEqual({
        reason: 'under-breach',
        breachRuns: 5,
      });
      expect(existsSync(scene.markerPath)).toBe(true);
    });
  });

  given('[case3] a trial whose run breaks a bound', () => {
    const scene = useBeforeAll(async () => genScene());

    then('it is refused with that run, and the marker stays', () => {
      const outcome = setMechQuarantineLifted(
        {
          quarantineDir: scene.quarantineDir,
          marker: genMarker(),
          line: LINE,
          how: {
            kind: 'trial',
            runs: 3,
            payloadPath: '/dev/null',
            repoPath: '/',
          },
          nowS: 1_800_000_000,
        },
        { getTrialOutcome: genTrial({ isOver: true }) },
      );
      expect(outcome.kind === 'refused' && outcome.refusal.reason).toEqual(
        'trial-over',
      );
      expect(existsSync(scene.markerPath)).toBe(true);
    });
  });

  given('[case4] a trial whose every run is under every bound', () => {
    const scene = useBeforeAll(async () => genScene());

    then('the marker is lifted', () => {
      const outcome = setMechQuarantineLifted(
        {
          quarantineDir: scene.quarantineDir,
          marker: genMarker(),
          line: LINE,
          how: {
            kind: 'trial',
            runs: 3,
            payloadPath: '/dev/null',
            repoPath: '/',
          },
          nowS: 1_800_000_000,
        },
        { getTrialOutcome: genTrial({ isOver: false }) },
      );
      expect(outcome.kind).toEqual('lifted');
      expect(existsSync(scene.markerPath)).toBe(false);
    });
  });
});
