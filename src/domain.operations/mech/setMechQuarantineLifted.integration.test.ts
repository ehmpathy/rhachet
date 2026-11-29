import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { MechQuarantineMarker } from '@src/domain.objects/MechQuarantineMarker';

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { asMechQuarantinePaths } from './asMechQuarantinePaths';
import type { MechUnitLine } from './asMechUnitLinesOfFiles';
import type { MechSystemctl } from './getOneMechSystemctl';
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
};

const UNIT_LINE: MechUnitLine = {
  ...LINE,
  kind: 'daemon',
  unit: 'guard.service',
  timer: null,
  cpuPerMinute: null,
};

/**
 * .what = a systemctl that answers `is-enabled` with one value
 */
const genSystemctl =
  (input: { enabled: string }): MechSystemctl =>
  ({ args }) => ({
    status: 0,
    stdout: args[0] === 'is-enabled' ? `${input.enabled}\n` : '',
  });

/**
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
            { systemctl: null, getTrialOutcome: genTrial({ isOver: false }) },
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
        { systemctl: null, getTrialOutcome: genTrial({ isOver: false }) },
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
        { systemctl: null, getTrialOutcome: genTrial({ isOver: true }) },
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
        { systemctl: null, getTrialOutcome: genTrial({ isOver: false }) },
      );
      expect(outcome.kind).toEqual('lifted');
      expect(existsSync(scene.markerPath)).toBe(false);
    });
  });

  given('[case5] a daemon whose unmask does not take', () => {
    const scene = useBeforeAll(async () => genScene());

    then('it is refused as still masked, and the marker stays', () => {
      const outcome = setMechQuarantineLifted(
        {
          quarantineDir: scene.quarantineDir,
          marker: genMarker({ kind: 'daemon' }),
          line: UNIT_LINE,
          how: { kind: 'plain' },
          nowS: 1_800_000_000,
        },
        { systemctl: genSystemctl({ enabled: 'masked' }) },
      );
      expect(outcome).toEqual({
        kind: 'refused',
        refusal: { reason: 'still-masked', enabled: 'masked' },
        trial: null,
      });
      expect(existsSync(scene.markerPath)).toBe(true);
    });
  });

  given('[case6] a daemon whose unmask takes', () => {
    const scene = useBeforeAll(async () => genScene());

    then('the marker is lifted, with the read-back', () => {
      const outcome = setMechQuarantineLifted(
        {
          quarantineDir: scene.quarantineDir,
          marker: genMarker({ kind: 'daemon' }),
          line: UNIT_LINE,
          how: { kind: 'plain' },
          nowS: 1_800_000_000,
        },
        { systemctl: genSystemctl({ enabled: 'enabled' }) },
      );
      expect(outcome).toEqual({
        kind: 'lifted',
        enabled: 'enabled',
        trial: null,
      });
      expect(existsSync(scene.markerPath)).toBe(false);
    });
  });

  given('[case7] a daemon asked to lift by trial', () => {
    const scene = useBeforeAll(async () => genScene());

    then('it is refused, and no unit is touched', () => {
      const calls: string[][] = [];
      const outcome = setMechQuarantineLifted(
        {
          quarantineDir: scene.quarantineDir,
          marker: genMarker({ kind: 'daemon' }),
          line: UNIT_LINE,
          how: {
            kind: 'trial',
            runs: 3,
            payloadPath: '/dev/null',
            repoPath: '/',
          },
          nowS: 1_800_000_000,
        },
        {
          systemctl: ({ args }) => {
            calls.push(args);
            return { status: 0, stdout: '' };
          },
        },
      );
      expect(outcome.kind === 'refused' && outcome.refusal.reason).toEqual(
        'trial-on-unit',
      );
      expect(calls).toEqual([]);
      expect(existsSync(scene.markerPath)).toBe(true);
    });
  });

  given('[case8] a cron marker whose line has left mech.yml', () => {
    const scene = useBeforeAll(async () => genScene());

    then(
      'a plain lift is refused, and the marker stays to find the mask by',
      () => {
        const calls: string[][] = [];
        const outcome = setMechQuarantineLifted(
          {
            quarantineDir: scene.quarantineDir,
            marker: genMarker({ kind: 'cron' }),
            line: null,
            how: { kind: 'plain' },
            nowS: 1_800_000_000,
          },
          {
            systemctl: ({ args }) => {
              calls.push(args);
              return { status: 0, stdout: '' };
            },
          },
        );
        expect(outcome).toEqual({
          kind: 'refused',
          refusal: { reason: 'unit-without-line' },
          trial: null,
        });
        expect(calls).toEqual([]);
        expect(existsSync(scene.markerPath)).toBe(true);
      },
    );
  });
});
