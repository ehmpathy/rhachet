import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { now } from 'iso-time';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';

const SEP = '\x1f';

/**
 * .what = the head line of a compiled record, as `init --hooks` writes it
 * .note = a literal, so this suite reads the contract and never the source
 */
const MECH_RECORD_HEAD =
  '# rhachet hooks.dispatch.mech · compiled from mech.yml at init --hooks; the dispatcher reads this file, never the yaml';

/**
 * .what = a compiled record of three priced lines of one role
 */
const RECORD_TEXT = [
  MECH_RECORD_HEAD,
  `#@source${SEP}.agent/repo=ehmpathy/role=mechanic/mech.yml`,
  ['repo=ehmpathy/role=mechanic', 'bash fast.sh', 'guard.fast', '^Bash', '', '1', '44', '85', 'mech.yml'].join(SEP),
  ['repo=ehmpathy/role=mechanic', 'bash slow.sh', 'check-permissions', '', '', '1', '20', '30', 'mech.yml'].join(SEP),
  ['repo=ehmpathy/role=mechanic', 'bash stop.sh', 'onstop', '', '', '0', '10', '20', 'mech.yml'].join(SEP),
  '',
].join('\n');

/**
 * .what = one ledger entry line, as the dispatcher appends it
 */
const asEntryLine = (input: {
  mech: string;
  at: number;
  cpu: number;
  wall: number;
  extra?: string;
}): string =>
  `{"mech":"${input.mech}","at":${input.at},"event":"PreToolUse","exit":0,"cpu":${input.cpu},"wall":${input.wall},"delegated":0,"struck":0,"load1":1.5${input.extra ?? ''}}`;

/**
 * .what = a temp repo with the record beside a plain `.claude` manifest path, and an optional
 *   ledger day file at the repo fallback dir (`.agent/.mech/ledger`)
 */
const genMechRepo = async (input: {
  entries: string[] | null;
  recordText?: string;
}) => {
  const repo = await genTestTempRepo({ fixture: 'minimal' });
  mkdirSync(join(repo.path, '.claude'), { recursive: true });
  writeFileSync(
    join(repo.path, '.claude', 'hooks.dispatch.mech'),
    input.recordText ?? RECORD_TEXT,
  );
  if (input.entries) {
    const ledgerDir = join(repo.path, '.agent', '.mech', 'ledger');
    mkdirSync(ledgerDir, { recursive: true });
    const day = now().slice(0, 10);
    writeFileSync(
      join(ledgerDir, `${day}.jsonl`),
      `${input.entries.join('\n')}\n`,
    );
  }
  return repo;
};

const ENV = { RHACHET_MECH_LEDGER_DIR: undefined };

describe('rhachet roles mech ledger', () => {
  given('[case1] a seat whose ledger has runs for two of its three lines', () => {
    const repo = useBeforeAll(async () => {
      const at = Math.floor(Date.now() / 1000) - 60;
      return genMechRepo({
        entries: [
          asEntryLine({ mech: 'ehmpathy.mechanic.guard.fast', at, cpu: 6, wall: 9 }),
          asEntryLine({ mech: 'ehmpathy.mechanic.guard.fast', at, cpu: 14, wall: 9 }),
          asEntryLine({ mech: 'ehmpathy.mechanic.guard.fast', at, cpu: 0, wall: 0, extra: ',"skipped":1' }),
          asEntryLine({ mech: 'ehmpathy.mechanic.check-permissions', at, cpu: 607, wall: 1043 }),
          asEntryLine({ mech: 'ehmpathy.mechanic.check-permissions', at, cpu: 880, wall: 1043 }),
          '{"mech":"torn',
        ],
      });
    });

    when('[t0] roles mech ledger', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'ledger'],
          cwd: repo.path,
          env: ENV,
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('a line within its bounds reads `within`, one past them reads `over (clean cpu)`', () => {
        expect(result.stdout).toMatch(/guard\.fast\s+2\s.*\swithin/);
        expect(result.stdout).toMatch(/check-permissions\s+2\s.*\sover \(clean cpu\)/);
      });

      then('a line with no entry reads `no data`, never a zero cost', () => {
        expect(result.stdout).toMatch(/onstop\s+0\s.*\sno data/);
      });

      then('the summary counts each verdict and names the unread line', () => {
        expect(result.stdout).toContain(
          'hooks = 3 · within = 1 · over = 1 · no data = 1 · thin deleg = 0',
        );
        expect(result.stdout).toContain('run ledger, 1 day file, 1d, 1 lines unread');
      });

      then('the readout renders as snapshotted — on STDOUT', () => {
        expect(asSnapshotSafe(result.stdout)).toMatchSnapshot('stdout-ledger');
      });
    });

    when('[t1] roles mech ledger --output json', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'ledger', '--output', 'json'],
          cwd: repo.path,
          env: ENV,
        }),
      );

      then('the same figures arrive as one json object', () => {
        expect(result.status).toEqual(0);
        const parsed = JSON.parse(result.stdout) as {
          files: string[];
          linesUnread: number;
          grades: Array<{ line: { key: string }; runs: number; verdict: string }>;
        };
        expect(parsed.files).toHaveLength(1);
        expect(parsed.linesUnread).toEqual(1);
        expect(
          parsed.grades.map((grade) => [grade.line.key, grade.runs, grade.verdict]),
        ).toEqual([
          ['ehmpathy.mechanic.guard.fast', 2, 'within'],
          ['ehmpathy.mechanic.check-permissions', 2, 'over (clean cpu)'],
          ['ehmpathy.mechanic.onstop', 0, 'no data'],
        ]);
      });
    });
  });

  given('[case2] a fresh seat with no ledger yet', () => {
    const repo = useBeforeAll(async () => genMechRepo({ entries: null }));

    when('[t0] roles mech ledger', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'ledger'],
          cwd: repo.path,
          env: ENV,
        }),
      );

      then('each line reads `no data`, and the source names zero day files', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain(
          'hooks = 3 · within = 0 · over = 0 · no data = 3 · thin deleg = 0',
        );
        expect(result.stdout).toContain('run ledger, 0 day files, 1d');
      });
    });
  });

  given('[case3] a --days value that is no whole number', () => {
    const repo = useBeforeAll(async () => genMechRepo({ entries: null }));

    when('[t0] roles mech ledger --days two', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'ledger', '--days', 'two'],
          cwd: repo.path,
          env: ENV,
          logOnError: false,
        }),
      );

      then('it refuses with exit 2 and names the fix', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('--days must be a positive whole number');
        expect(result.stderr).toContain('--days 3');
      });
    });
  });
});

/**
 * .what = a quarantine root with a marker for each key named, as a trip writes them
 */
const genQuarantineDir = (input: { keys: string[] }): string => {
  const dir = genTempDir({ slug: 'roles-mech-quarantine' });
  mkdirSync(join(dir, 'tools'), { recursive: true });
  mkdirSync(join(dir, 'strikes'), { recursive: true });
  input.keys.forEach((key) => {
    writeFileSync(
      join(dir, 'tools', `${key}.json`),
      `${JSON.stringify({
        tool: key.split('.').slice(2).join('.'),
        kind: 'hook',
        key,
        safety: false,
        breach: { runs: 3, window_s: 3600, over: [{}, {}, {}], share_pct: 5, window_runs: 60 },
        trips: 1,
        at: 1764374400,
      })}\n`,
    );
    writeFileSync(join(dir, 'strikes', `${key}.tsv`), '1764374400\tcpu\t90\t80\t1.5\tseat\t\n');
  });
  return dir;
};

describe('rhachet roles mech quarantine', () => {
  given('[case1] a seat with no marker', () => {
    const scene = useBeforeAll(async () => {
      const repo = await genMechRepo({ entries: null });
      const env = { ...ENV, RHACHET_QUARANTINE_DIR: genQuarantineDir({ keys: [] }) };
      return { repo, env };
    });

    when('[t0] roles mech quarantine get', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'quarantine', 'get'],
          cwd: scene.repo.path,
          env: scene.env,
        }),
      );

      then('exit 0, the empty line, and every priced line', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('   ├─ no mech quarantined');
        expect(result.stdout).toContain('      ├─ ehmpathy.mechanic.guard.fast · cpu 44 · wall 85');
      });

      then('the readout renders as snapshotted — on STDOUT', () => {
        expect(asSnapshotSafe(result.stdout)).toMatchSnapshot('stdout-get-empty');
      });
    });

    when('[t1] roles mech quarantine get --mech guard.fst (a name no line and no marker knows)', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'quarantine', 'get', '--mech', 'guard.fst'],
          cwd: scene.repo.path,
          env: scene.env,
          logOnError: false,
        }),
      );

      then('exit 2, stdout empty, and stderr names the nearest keys and the fix', () => {
        expect(result.status).toEqual(2);
        expect(result.stdout).toEqual('');
        expect(result.stderr).toContain(
          '✋ ConstraintError: no mech is named `guard.fst`: no mech.yml line and no marker holds it, so its quarantine state is unknown, not free',
        );
        expect(result.stderr).toContain('   ├─ nearest: ehmpathy.mechanic.guard.fast');
        expect(result.stderr).toContain(
          '   └─ fix: name a line from `rhx roles mech quarantine get`, or its full key',
        );
      });

      then('the refusal renders as snapshotted — on STDERR', () => {
        expect(asSnapshotSafe(result.stderr)).toMatchSnapshot('stderr-get-unknown');
      });
    });
  });

  given('[case2] a seat whose onstop line is benched', () => {
    const scene = useBeforeAll(async () => {
      const repo = await genMechRepo({ entries: null });
      const dir = genQuarantineDir({ keys: ['ehmpathy.mechanic.onstop'] });
      const env = { ...ENV, RHACHET_QUARANTINE_DIR: dir };
      const run = (args: string[]) =>
        invokeRhachetCliBinary({ args, cwd: repo.path, env, logOnError: false });
      const marker = join(dir, 'tools', 'ehmpathy.mechanic.onstop.json');
      const strikes = join(dir, 'strikes', 'ehmpathy.mechanic.onstop.tsv');

      const get = run(['roles', 'mech', 'quarantine', 'get', '--mech', 'onstop']);
      const plan = run(['roles', 'mech', 'quarantine', 'del', '--mech', 'onstop']);
      const isMarkerAfterPlan = existsSync(marker);
      const apply = run(['roles', 'mech', 'quarantine', 'del', '--mech', 'onstop', '--mode', 'apply']);
      const isMarkerAfterApply = existsSync(marker);
      const strikesAfterApply = readFileSync(strikes, 'utf-8');
      const again = run(['roles', 'mech', 'quarantine', 'del', '--mech', 'onstop', '--mode', 'apply']);
      return { get, plan, isMarkerAfterPlan, apply, isMarkerAfterApply, strikesAfterApply, again };
    });

    when('[t0] get --mech onstop (a short name)', () => {
      then('the marker alone, by its full key, with its receipt and the lift command', () => {
        expect(scene.get.status).toEqual(0);
        expect(scene.get.stdout).toContain('🪝 roles mech quarantine get --mech onstop');
        expect(scene.get.stdout).toContain('      └─ ehmpathy.mechanic.onstop');
        expect(scene.get.stdout).toContain('kind hook · 3 of 60 runs over its line (5%) · since 2025-11-29T00:00:00Z');
        expect(scene.get.stdout).toContain('lift with rhx roles mech quarantine del --mech ehmpathy.mechanic.onstop');
        expect(scene.get.stdout).not.toContain('└─ lines');
      });
    });

    when('[t1] del --mech onstop (plan by default)', () => {
      then('a plan branch, and the marker stays', () => {
        expect(scene.plan.status).toEqual(0);
        expect(scene.plan.stdout).toContain('   └─ plan');
        expect(scene.plan.stdout).toContain(
          '      ├─ lift ehmpathy.mechanic.onstop (clear its strikes and its marker)',
        );
        expect(scene.plan.stdout).toContain('      └─ --mode apply removes the marker');
        expect(scene.isMarkerAfterPlan).toEqual(true);
      });
    });

    when('[t2] del --mech onstop --mode apply', () => {
      then('a lifted branch: the marker is gone, and the strikes are cleared', () => {
        expect(scene.apply.status).toEqual(0);
        expect(scene.apply.stdout).toContain('   └─ lifted');
        expect(scene.apply.stdout).toContain('      └─ ehmpathy.mechanic.onstop (strikes cleared)');
        expect(scene.isMarkerAfterApply).toEqual(false);
        expect(scene.strikesAfterApply).toEqual('');
      });

      then('the plan and the lift render as snapshotted — on STDOUT', () => {
        expect(
          asSnapshotSafe([scene.get.stdout, scene.plan.stdout, scene.apply.stdout].join('\n')),
        ).toMatchSnapshot('stdout-get-plan-apply');
      });
    });

    when('[t3] del --mode apply again, with no marker left', () => {
      then('exit 2: naught is lifted, and stderr names where to look', () => {
        expect(scene.again.status).toEqual(2);
        expect(scene.again.stderr).toContain('ehmpathy.mechanic.onstop has no marker');
        expect(scene.again.stderr).toContain('rhx roles mech quarantine get');
      });
    });
  });

  given('[case3] two benched lines, one cured and one that still burns (vision case=7 [t2] [t3])', () => {
    // the cured line runs `true`; the burner spins bash past a 1 ms cpu line
    const recordText = [
      MECH_RECORD_HEAD,
      `#@source${SEP}.agent/repo=ehmpathy/role=mechanic/mech.yml`,
      ['repo=ehmpathy/role=mechanic', 'true', 'cured', '', '', '0', '1000', '60000', 'mech.yml'].join(SEP),
      ['repo=ehmpathy/role=mechanic', "bash -c 'i=0; while ((i<200000)); do ((i++)); done'", 'burner', '', '', '0', '1', '60000', 'mech.yml'].join(SEP),
      '',
    ].join('\n');
    const scene = useBeforeAll(async () => {
      const repo = await genMechRepo({ entries: null, recordText });
      const dir = genQuarantineDir({
        keys: ['ehmpathy.mechanic.cured', 'ehmpathy.mechanic.burner'],
      });
      const env = { ...ENV, RHACHET_QUARANTINE_DIR: dir };
      const run = (args: string[]) =>
        invokeRhachetCliBinary({ args, cwd: repo.path, env, logOnError: false });
      const cured = run(['roles', 'mech', 'quarantine', 'del', '--mech', 'cured', '--trial', '3', '--mode', 'apply']);
      const burner = run(['roles', 'mech', 'quarantine', 'del', '--mech', 'burner', '--trial', '3', '--mode', 'apply']);
      return {
        cured,
        burner,
        isCuredMarker: existsSync(join(dir, 'tools', 'ehmpathy.mechanic.cured.json')),
        curedStub: existsSync(join(dir, 'tools', 'ehmpathy.mechanic.cured.released'))
          ? readFileSync(join(dir, 'tools', 'ehmpathy.mechanic.cured.released'), 'utf-8')
          : null,
        isBurnerMarker: existsSync(join(dir, 'tools', 'ehmpathy.mechanic.burner.json')),
      };
    });

    when('[t0] the cured line, by a trial of 3', () => {
      then('5 empty runs set the baseline, each run is net of it, and the line is lifted', () => {
        expect(scene.cured.status).toEqual(0);
        expect(scene.cured.stdout).toMatch(/├─ baseline = 5 empty runs · cpu \d+ ms · wall \d+ ms/);
        expect(scene.cured.stdout).toMatch(/├─ run 3 = cpu \d+ · wall \d+ \(net of baseline\)/);
        expect(scene.cured.stdout).toContain(
          '      └─ ehmpathy.mechanic.cured (released by trial, 3 runs under every bound)',
        );
        expect(scene.isCuredMarker).toEqual(false);
      });

      then('a stub names the release by trial and its window', () => {
        expect(scene.curedStub).toContain('released.by: trial');
        expect(scene.curedStub).toContain('tool: ehmpathy.mechanic.cured');
        expect(scene.curedStub).toContain('window_s: 3600');
      });
    });

    when('[t1] the burner, by a trial of 3', () => {
      then('the release is refused, exit 2, and the marker stays', () => {
        expect(scene.burner.status).toEqual(2);
        expect(scene.burner.stdout).toEqual('');
        expect(scene.burner.stderr).toMatch(
          /✋ ConstraintError: trial refused: run 1 spent cpu \d+ ms against a line of 1/,
        );
        expect(scene.burner.stderr).toContain('   ├─ mech = ehmpathy.mechanic.burner');
        expect(scene.burner.stderr).toContain('   ├─ the marker stays');
        expect(scene.burner.stderr).toContain('   └─ fix: cure the cost, then retry the trial');
        expect(scene.isBurnerMarker).toEqual(true);
      });
    });
  });
});
