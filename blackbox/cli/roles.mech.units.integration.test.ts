import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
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
 * .note = an invocation no answer names exits 1, as systemctl exits on a verb it cannot serve; an
 *   answer with an empty `stdout` is a verb that succeeds and prints no output; an answer with
 *   `isGlob` reads each `*` of its args as a glob
 * .note = this stand-in does NOT cover the real mask and unmask semantics: a masked unit still
 *   answers `is-enabled` as the suite scripted it, no unit file is read, and no unit runs. it
 *   proves what the cli asks of systemctl and how the cli reads each answer, and none of what
 *   systemd does with it. that is why this suite is integration, and not acceptance
 */
const asStandinSystemctl = (input: {
  logPath: string;
  isReachable: boolean;
  answers: Array<{ args: string; stdout: string; isGlob?: boolean }>;
}): string =>
  [
    '#!/usr/bin/env bash',
    'shift',
    `printf '%s\\n' "$*" >> '${input.logPath}'`,
    'case "$*" in',
    `  'show-environment') exit ${input.isReachable ? 0 : 1} ;;`,
    ...input.answers.map((answer) => {
      const pattern = answer.isGlob
        ? answer.args
            .split('*')
            .map((part) => `'${part}'`)
            .join('*')
        : `'${answer.args}'`;
      const reply =
        answer.stdout === ''
          ? ':'
          : `printf '%s\\n' '${answer.stdout.split('\n').join("' '")}'`;
      return `  ${pattern}) ${reply} ;;`;
    }),
    '  *) exit 1 ;;',
    'esac',
    '',
  ].join('\n');

/**
 * .what = the verbs that change a unit, answered with success and no output
 * .note = each scene that installs, strikes, or lifts needs them: the stand-in refuses a verb it
 *   does not name
 */
const ANSWERS_OF_CHANGE: Array<{
  args: string;
  stdout: string;
  isGlob?: boolean;
}> = [
  { args: 'daemon-reload', stdout: '' },
  { args: 'enable --now rhachet-mech-poll-*.timer', stdout: '', isGlob: true },
  { args: 'mask nightly.timer', stdout: '' },
  { args: 'stop --no-block nightly.service', stdout: '' },
  { args: 'unmask nightly.service nightly.timer', stdout: '' },
  { args: 'start nightly.timer', stdout: '' },
];

/**
 * .what = a temp repo with one role that prices a cron and a daemon, and a stand-in systemctl
 */
const genUnitRepo = async (input: {
  isReachable: boolean;
  answers: Array<{ args: string; stdout: string; isGlob?: boolean }>;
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

/**
 * .what = mask the bytes of a unit readout that move per run: the poll timer's id, ms figures,
 *   and epoch seconds
 */
const asMasked = (text: string): string =>
  asSnapshotSafe(text)
    .replace(/rhachet-mech-poll-[0-9a-f]{8}/g, 'rhachet-mech-poll-<id>')
    .replace(/\b\d+ ms\b/g, '<n> ms')
    .replace(/\b1\d{9}\b/g, '<epoch>');

describe('rhachet roles mech units, against a stand-in systemctl', () => {
  given('[case1] a host with no user systemd, as a stand-in tells it', () => {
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

      then('it refuses with exit 2, names the fix, and echoes the args', () => {
        expect(result.status).toEqual(2);
        expect(result.stdout).toEqual('');
        expect(result.stderr).toContain(
          '✋ ConstraintError: unit quarantine needs systemd user units, and this host has none',
        );
        expect(result.stderr).toContain('hook quarantine works here as-is');
        expect(result.stderr).toContain('[args] roles,mech,units,census');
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
          ...ANSWERS_OF_CHANGE,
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

      then('the plan renders as snapshotted — on STDOUT', () => {
        expect(asMasked(result.stdout)).toMatchSnapshot('stdout-install-plan');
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

      then('the apply renders as snapshotted — on STDOUT', () => {
        expect(asMasked(result.stdout)).toMatchSnapshot('stdout-install-apply');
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

      then('the strike renders as snapshotted — on STDOUT', () => {
        expect(asMasked(result.stdout)).toMatchSnapshot('stdout-strike');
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

      then('a trial of a unit is refused with exit 2, and the args are echoed', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('a trial runs only a hook');
        expect(result.stderr).toContain(
          '[args] roles,mech,quarantine,del,--mech,.this.ops.nightly,--trial,3',
        );
      });

      then('the refusal renders as snapshotted — on STDERR', () => {
        expect(asMasked(result.stderr)).toMatchSnapshot('stderr-del-unit-trial');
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

      then('the lift renders as snapshotted — on STDOUT', () => {
        expect(asMasked(result.stdout)).toMatchSnapshot('stdout-del-unit-apply');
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

  given('[case3] a priced daemon that spends cpu between two polls', () => {
    const asWatcherAnswer = (input: { nsec: number }) => ({
      args: 'show -p ActiveState,CPUUsageNSec watcher.service',
      stdout: `ActiveState=active\nCPUUsageNSec=${input.nsec}`,
    });
    const scene = useBeforeAll(async () => {
      const unit = await genUnitRepo({
        isReachable: true,
        answers: [asWatcherAnswer({ nsec: 1_000_000_000 })],
      });
      const run = () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'units', 'poll'],
          cwd: unit.repo.path,
          env: unit.env,
        });
      const first = run();
      // the rate needs a later second than the baseline, and a counter that has not fallen
      await new Promise((done) => setTimeout(done, 2100));
      writeFileSync(
        join(unit.scratch, 'systemctl'),
        asStandinSystemctl({
          logPath: join(unit.scratch, 'systemctl.log'),
          isReachable: true,
          answers: [asWatcherAnswer({ nsec: 1_005_000_000 })],
        }),
      );
      const second = run();
      return {
        first,
        second,
        baselineFiles: readdirSync(join(unit.scratch, 'quarantine', 'poll')),
      };
    });

    when('[t0] roles mech units poll, the first read', () => {
      then('the daemon reads as a baseline, with no rate yet', () => {
        expect(scene.first.status).toEqual(0);
        expect(scene.first.stderr).toEqual('');
        expect(scene.first.stdout).toContain('🪝 roles mech units poll');
        expect(scene.first.stdout).toContain('.this.ops.watcher = baseline');
        expect(scene.first.stdout).not.toContain('.this.ops.nightly');
      });

      then('the baseline renders as snapshotted — on STDOUT', () => {
        expect(asMasked(scene.first.stdout)).toMatchSnapshot(
          'stdout-poll-baseline',
        );
      });
    });

    when('[t1] roles mech units poll, a later read of a daemon within its gate', () => {
      then('the daemon reads as measured, and one baseline file stands', () => {
        expect(scene.second.status).toEqual(0);
        expect(scene.second.stderr).toEqual('');
        expect(scene.second.stdout).toContain('.this.ops.watcher = measured');
        expect(scene.baselineFiles).toEqual(['.this.ops.watcher']);
      });

      then('the rate renders as snapshotted — on STDOUT', () => {
        expect(asMasked(scene.second.stdout)).toMatchSnapshot(
          'stdout-poll-measured',
        );
      });
    });
  });
});
