import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

import { given, then, useBeforeAll, when } from 'test-fns';

import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';

/**
 * .what = the keys the strike asks systemd for, as one `show -p` arg
 * .note = a literal, so this suite reads the contract and never the source
 */
const SHOW_KEYS_OF_RUN =
  'CPUUsageNSec,ExecMainStartTimestampMonotonic,ExecMainExitTimestampMonotonic,ExecMainCode,ExecMainStatus,Result';

/**
 * .what = a stand-in `systemctl`: each call's args (after `--user`) go to a log, and each answer
 *   is a case of the args
 * .note = `isReachable: false` answers `show-environment` with exit 1, as a host with no user
 *   manager does
 */
const asStandinSystemctl = (input: {
  logPath: string;
  isReachable: boolean;
  answers: Array<{ args: string; stdout: string }>;
}): string =>
  [
    '#!/usr/bin/env bash',
    'shift',
    `printf '%s\\n' "$*" >> '${input.logPath}'`,
    'case "$*" in',
    `  'show-environment') exit ${input.isReachable ? 0 : 1} ;;`,
    ...input.answers.map(
      (answer) =>
        `  '${answer.args}') printf '%s\\n' '${answer.stdout.split('\n').join("' '")}' ;;`,
    ),
    'esac',
    'exit 0',
    '',
  ].join('\n');

/**
 * .what = a temp repo with one role that prices a cron and a daemon, and a stand-in systemctl
 */
const genUnitRepo = async (input: {
  isReachable: boolean;
  answers: Array<{ args: string; stdout: string }>;
}) => {
  const repo = await genTestTempRepo({ fixture: 'minimal' });
  const roleDir = join(repo.path, '.agent', 'repo=.this', 'role=ops');
  mkdirSync(roleDir, { recursive: true });
  writeFileSync(
    join(roleDir, 'mech.yml'),
    [
      'cron:',
      '  nightly:',
      '    timer: nightly.timer',
      '    run: bash nightly.sh',
      '    breach: { runs: 1, window: 1h }',
      '    cost:',
      '      pute:',
      '        cpu: 5000',
      'daemon:',
      '  watcher:',
      '    unit: watcher.service',
      '    cost:',
      '      pute:',
      '        cpu.per.min: 600',
      '',
    ].join('\n'),
  );
  const scratch = join(repo.path, '.scratch');
  mkdirSync(scratch, { recursive: true });
  const logPath = join(scratch, 'systemctl.log');
  writeFileSync(logPath, '');
  const systemctlPath = join(scratch, 'systemctl');
  writeFileSync(
    systemctlPath,
    asStandinSystemctl({
      logPath,
      isReachable: input.isReachable,
      answers: input.answers,
    }),
  );
  chmodSync(systemctlPath, 0o755);
  const env = {
    CLAUDE_PROJECT_DIR: repo.path,
    CLAUDE_CONFIG_DIR: undefined,
    RHACHET_MECH_SYSTEMCTL: systemctlPath,
    RHACHET_MECH_UNIT_DIR: join(scratch, 'units'),
    RHACHET_MECH_LEDGER_DIR: join(scratch, 'ledger'),
    RHACHET_QUARANTINE_DIR: join(scratch, 'quarantine'),
    RHACHET_MECH_PROC_DIR: join(scratch, 'proc-absent'),
  };
  const readLog = (): string[] =>
    readFileSync(logPath, 'utf-8').split('\n').filter(Boolean);
  return { repo, scratch, env, readLog };
};

describe('rhachet roles mech units', () => {
  given('[case1] a host with no user systemd', () => {
    const scene = useBeforeAll(async () =>
      genUnitRepo({ isReachable: false, answers: [] }),
    );

    when('[t0] roles mech units census', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'units', 'census'],
          cwd: scene.repo.path,
          env: scene.env,
        }),
      );

      then('it refuses with exit 2, and names the fix', () => {
        expect(result.status).toEqual(2);
        expect(result.stdout).toEqual('');
        expect(result.stderr).toContain(
          '✋ ConstraintError: unit quarantine needs systemd user units, and this host has none',
        );
        expect(result.stderr).toContain(
          'hook and skill quarantine work here as-is',
        );
      });

      then('the refusal renders as snapshotted — on STDERR', () => {
        expect(
          asSnapshotSafe(result.stderr).replace(
            /checked = \S+/,
            'checked = <systemctl>',
          ),
        ).toMatchSnapshot('stderr-no-systemd');
      });
    });

    when('[t1] roles mech units install --mode apply', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'units', 'install', '--mode', 'apply'],
          cwd: scene.repo.path,
          env: scene.env,
        }),
      );

      then('it refuses with exit 2, and writes no unit file', () => {
        expect(result.status).toEqual(2);
        expect(existsSync(join(scene.scratch, 'units'))).toBe(false);
      });
    });
  });

  given('[case2] a host with a user systemd, and a priced cron and daemon', () => {
    const scene = useBeforeAll(async () =>
      genUnitRepo({
        isReachable: true,
        answers: [
          {
            args: `show -p ${SHOW_KEYS_OF_RUN} nightly.service`,
            stdout: 'Result=timeout',
          },
          {
            args: 'show -p LoadState nightly.timer',
            stdout: 'LoadState=loaded',
          },
          { args: 'is-enabled nightly.service', stdout: 'static' },
          {
            args: 'list-units --all --plain --no-legend --no-pager --type=service,timer',
            stdout: 'nightly.timer loaded active\nother.service loaded active',
          },
          {
            args: 'list-unit-files --plain --no-legend --no-pager --type=service,timer',
            stdout: 'nightly.service static\nwatcher.service masked',
          },
          { args: 'is-enabled watcher.service', stdout: 'masked' },
        ],
      }),
    );

    when('[t0] roles mech units install (plan by default)', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'units', 'install'],
          cwd: scene.repo.path,
          env: scene.env,
        }),
      );

      then('it names each line and each file, and writes none', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('.this.ops.nightly (cron, nightly.service)');
        expect(result.stdout).toContain('.this.ops.watcher (daemon, watcher.service)');
        expect(result.stdout).toContain('nightly.service.d/50-rhachet-mech.conf');
        expect(existsSync(join(scene.scratch, 'units'))).toBe(false);
      });
    });

    when('[t1] roles mech units install --mode apply --enable', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'units', 'install', '--mode', 'apply', '--enable'],
          cwd: scene.repo.path,
          env: scene.env,
        }),
      );

      then('a drop-in calls the strike, and the manager reloads', () => {
        expect(result.status).toEqual(0);
        const dropin = readFileSync(
          join(scene.scratch, 'units', 'nightly.service.d', '50-rhachet-mech.conf'),
          'utf-8',
        );
        expect(dropin).toContain('CPUAccounting=yes');
        expect(dropin).toContain('roles mech units strike --unit %n');
        expect(scene.readLog()).toContain('daemon-reload');
        expect(
          scene.readLog().some((call) => /^enable --now rhachet-mech-poll-[0-9a-f]{8}\.timer$/.test(call)),
        ).toBe(true);
      });
    });

    when('[t2] roles mech units strike --unit nightly.service, a run systemd cut', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'units', 'strike', '--unit', 'nightly.service'],
          cwd: scene.repo.path,
          env: scene.env,
        }),
      );

      then('the cron trips: a marker of kind cron, and its timer masked', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('tripped = .this.ops.nightly');
        const marker = JSON.parse(
          readFileSync(
            join(scene.scratch, 'quarantine', 'tools', '.this.ops.nightly.json'),
            'utf-8',
          ),
        );
        expect(marker.kind).toEqual('cron');
        expect(scene.readLog()).toContain('mask nightly.timer');
        expect(scene.readLog()).toContain('stop --no-block nightly.service');
      });
    });

    when('[t3] roles mech quarantine del --mech .this.ops.nightly (plan by default)', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'quarantine', 'del', '--mech', '.this.ops.nightly'],
          cwd: scene.repo.path,
          env: scene.env,
        }),
      );

      then('the plan names the unmask and the start, and the marker stays', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('unmask nightly.service and nightly.timer');
        expect(result.stdout).toContain('start nightly.timer');
        expect(
          existsSync(join(scene.scratch, 'quarantine', 'tools', '.this.ops.nightly.json')),
        ).toBe(true);
      });

      then('the plan renders as snapshotted — on STDOUT', () => {
        expect(asSnapshotSafe(result.stdout)).toMatchSnapshot('stdout-del-unit-plan');
      });
    });

    when('[t4] roles mech quarantine del --mech .this.ops.nightly --trial 3', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'quarantine', 'del', '--mech', '.this.ops.nightly', '--trial', '3'],
          cwd: scene.repo.path,
          env: scene.env,
        }),
      );

      then('a trial of a unit is refused with exit 2', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('a trial runs only a hook');
      });
    });

    when('[t5] roles mech quarantine del --mech .this.ops.nightly --mode apply', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'quarantine', 'del', '--mech', '.this.ops.nightly', '--mode', 'apply'],
          cwd: scene.repo.path,
          env: scene.env,
        }),
      );

      then('the unit is unmasked and started, and the marker is lifted', () => {
        expect(result.status).toEqual(0);
        expect(scene.readLog()).toContain('unmask nightly.service nightly.timer');
        expect(scene.readLog()).toContain('start nightly.timer');
        expect(
          existsSync(join(scene.scratch, 'quarantine', 'tools', '.this.ops.nightly.json')),
        ).toBe(false);
      });
    });

    when('[t6] roles mech units census', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'units', 'census'],
          cwd: scene.repo.path,
          env: scene.env,
        }),
      );

      then('each unit is named by its line or as unpriced, and the orphan mask is named', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('nightly.timer = .this.ops.nightly');
        expect(result.stdout).toContain('other.service = unpriced');
        expect(result.stdout).toContain(
          'watcher.service (of .this.ops.watcher, no marker; fix = systemctl --user unmask watcher.service)',
        );
      });

      then('the census renders as snapshotted — on STDOUT', () => {
        expect(asSnapshotSafe(result.stdout)).toMatchSnapshot('stdout-census');
      });
    });
  });
});
