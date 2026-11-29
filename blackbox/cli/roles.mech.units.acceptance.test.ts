import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { given, then, useBeforeAll, when } from 'test-fns';

import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';

/**
 * .what = a temp repo with one role that prices a cron and a daemon, and an env that gives the
 *   cli no user systemd manager
 * .note = no stand-in: the cli runs the host's real `systemctl`, and the refusal is the host's
 *   own truth. the env points the user manager's runtime dir at a path that is absent, and drops
 *   the session bus address, so a host with systemd answers as a host with none does. the cases
 *   that need a reachable manager run against a stand-in, in `roles.mech.units.integration.test.ts`
 */
const genNoSystemdRepo = async () => {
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
  const env = {
    CLAUDE_PROJECT_DIR: repo.path,
    CLAUDE_CONFIG_DIR: undefined,
    XDG_RUNTIME_DIR: join(scratch, 'runtime-absent'),
    DBUS_SESSION_BUS_ADDRESS: undefined,
    RHACHET_MECH_UNIT_DIR: join(scratch, 'units'),
    RHACHET_MECH_LEDGER_DIR: join(scratch, 'ledger'),
    RHACHET_QUARANTINE_DIR: join(scratch, 'quarantine'),
    RHACHET_MECH_PROC_DIR: join(scratch, 'proc-absent'),
  };
  return { repo, scratch, env };
};

/**
 * .what = mask the bytes of a refusal that move per host: the systemctl the cli names it checked
 */
const asMasked = (text: string): string =>
  asSnapshotSafe(text).replace(/checked = \S+/, 'checked = <systemctl>');

describe('rhachet roles mech units', () => {
  given('[case1] a host with no user systemd', () => {
    const scene = useBeforeAll(async () => genNoSystemdRepo());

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
        expect(asMasked(result.stderr)).toMatchSnapshot('stderr-no-systemd');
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

      then('it refuses with exit 2, writes no unit file, and echoes the args', () => {
        expect(result.status).toEqual(2);
        expect(result.stdout).toEqual('');
        expect(result.stderr).toContain(
          '✋ ConstraintError: unit quarantine needs systemd user units, and this host has none',
        );
        expect(result.stderr).toContain(
          '[args] roles,mech,units,install,--mode,apply',
        );
        expect(existsSync(join(scene.scratch, 'units'))).toBe(false);
      });

      then('the refusal renders as snapshotted — on STDERR', () => {
        expect(asMasked(result.stderr)).toMatchSnapshot(
          'stderr-install-no-systemd',
        );
      });
    });
  });

  given('[case2] init --hooks on a host with no user systemd, with one benched line and one safety line over its line', () => {
    const scene = useBeforeAll(async () => {
      const one = await genNoSystemdRepo();
      const dir = join(one.scratch, 'quarantine');
      mkdirSync(join(dir, 'tools'), { recursive: true });
      const asMarker = (input: { key: string; safety: boolean }) =>
        `${JSON.stringify({
          tool: input.key.split('.').slice(2).join('.'),
          kind: 'hook',
          key: input.key,
          safety: input.safety,
          breach: { runs: 3, window_s: 3600, over: [{}, {}, {}], share_pct: 5, window_runs: 60 },
          trips: 1,
          at: 1764374400,
        })}\n`;
      writeFileSync(
        join(dir, 'tools', 'ehmpathy.mechanic.onstop.json'),
        asMarker({ key: 'ehmpathy.mechanic.onstop', safety: false }),
      );
      writeFileSync(
        join(dir, 'tools', 'ehmpathy.mechanic.guard.fast.json'),
        asMarker({ key: 'ehmpathy.mechanic.guard.fast', safety: true }),
      );
      return one;
    });

    when('[t0] init --hooks', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['init', '--hooks'],
          cwd: scene.repo.path,
          env: scene.env,
          logOnError: false,
        }),
      );

      then('it succeeds, and the hook lines report names each group', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('🧮 hook lines');
        expect(result.stdout).toContain('quarantined');
        expect(result.stdout).toContain('ehmpathy.mechanic.onstop');
        expect(result.stdout).toContain('unsupported');
        expect(result.stdout).toContain('(cron, no systemd user on this host)');
        expect(result.stdout).toContain('(daemon, no systemd user on this host)');
        expect(result.stdout).toContain('✋ over its line, a safety hook kept live');
        expect(result.stdout).toContain(
          'cure its cost, then rhx roles mech quarantine del --mech ehmpathy.mechanic.guard.fast',
        );
      });

      then('the report renders as snapshotted — on STDOUT', () => {
        expect(asMasked(result.stdout)).toMatchSnapshot('stdout-init-hooks-groups');
      });
    });
  });
});
