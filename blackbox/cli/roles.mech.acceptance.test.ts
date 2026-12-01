import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { now } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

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
  load1?: number;
  extra?: string;
}): string =>
  `{"mech":"${input.mech}","at":${input.at},"event":"PreToolUse","exit":0,"cpu":${input.cpu},"wall":${input.wall},"delegated":0,"struck":0,"load1":${input.load1 ?? 1.5}${input.extra ?? ''}}`;

/**
 * .what = mask the bytes of a readout that move per run: ms figures, the cpu and wall pair of a
 *   run, and the stock twin's pair
 */
const asMasked = (text: string): string =>
  asSnapshotSafe(text)
    .replace(/\b\d+ ms\b/g, '<n> ms')
    .replace(/\(stock \d+ · \d+\)/g, '(stock <n> · <n>)')
    .replace(/cpu \d+ · wall \d+/g, 'cpu <n> · wall <n>');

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

// no seat from the host session leaks in: each case names its own repo by its cwd or its env
const ENV = {
  RHACHET_MECH_LEDGER_DIR: undefined,
  CLAUDE_PROJECT_DIR: undefined,
  CLAUDE_CONFIG_DIR: undefined,
};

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

      then('the json renders as snapshotted — on STDOUT', () => {
        // the day file is named for the day of the run, so its name is masked
        expect(
          asSnapshotSafe(result.stdout).replace(
            /\d{4}-\d{2}-\d{2}\.jsonl/g,
            '<day>.jsonl',
          ),
        ).toMatchSnapshot('stdout-ledger-json');
      });
    });
  });

  given('[case1b] the same seat, run from a subdir of its repo', () => {
    const scene = useBeforeAll(async () => {
      const at = Math.floor(Date.now() / 1000) - 60;
      const repo = await genMechRepo({
        entries: [
          asEntryLine({ mech: 'ehmpathy.mechanic.guard.fast', at, cpu: 6, wall: 9 }),
          asEntryLine({ mech: 'ehmpathy.mechanic.check-permissions', at, cpu: 607, wall: 1043 }),
        ],
      });
      const subdir = join(repo.path, 'packages', 'deep');
      mkdirSync(subdir, { recursive: true });
      const args = ['roles', 'mech', 'ledger', '--output', 'json'];
      const fromRoot = invokeRhachetCliBinary({ args, cwd: repo.path, env: ENV });
      const fromSubdir = invokeRhachetCliBinary({
        args,
        cwd: subdir,
        env: { ...ENV, CLAUDE_PROJECT_DIR: repo.path },
      });
      return { fromRoot, fromSubdir };
    });

    when('[t0] roles mech ledger, with CLAUDE_PROJECT_DIR at the repo root and a cwd below it', () => {
      then('it reads the same day files and the same lines as a run from the root', () => {
        expect(scene.fromRoot.status).toEqual(0);
        expect(scene.fromSubdir.status).toEqual(0);
        const root = JSON.parse(scene.fromRoot.stdout);
        const subdir = JSON.parse(scene.fromSubdir.stdout);
        expect(root.files).toHaveLength(1);
        expect(subdir.files).toEqual(root.files);
        expect(subdir.linesUnread).toEqual(root.linesUnread);
        expect(subdir.grades).toEqual(root.grades);
        expect(
          Array.from(subdir.grades, (grade: { line: { key: string }; runs: number }) => [
            grade.line.key,
            grade.runs,
          ]),
        ).toEqual([
          ['ehmpathy.mechanic.guard.fast', 1],
          ['ehmpathy.mechanic.check-permissions', 1],
          ['ehmpathy.mechanic.onstop', 0],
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

      then('the fresh readout renders as snapshotted — on STDOUT', () => {
        expect(asSnapshotSafe(result.stdout)).toMatchSnapshot(
          'stdout-ledger-fresh',
        );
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
        expect(result.stderr).toContain('[args] roles,mech,ledger,--days,two');
      });

      then('the refusal renders as snapshotted — on STDERR', () => {
        expect(asSnapshotSafe(result.stderr)).toMatchSnapshot(
          'stderr-ledger-days-two',
        );
      });
    });
  });
});
/**
 * .what = a seat with one priced role: its mech.yml, its manifest, its record, and a ledger
 * .note = guard and check are wired; spare is declared and wired by no rule; one `*` rule is
 *   unpriced; guard runs past its cpu line in each of its 20 runs
 */
const genCostRepo = async () => {
  const at = Math.floor(Date.now() / 1000) - 60;
  const repo = await genMechRepo({
    recordText: [
      MECH_RECORD_HEAD,
      `#@source${SEP}.agent/repo=ehmpathy/role=mechanic/mech.yml`,
      ['repo=ehmpathy/role=mechanic', 'bash hooks/guard.sh', 'guard', '', '', '0', '40', '100', 'mech.yml'].join(SEP),
      ['repo=ehmpathy/role=mechanic', 'bash hooks/check.sh', 'check', '', '', '0', '40', '100', 'mech.yml'].join(SEP),
      '',
    ].join('\n'),
    entries: [
      ...Array.from({ length: 20 }, () =>
        asEntryLine({ mech: 'ehmpathy.mechanic.guard', at, cpu: 90, wall: 150 }),
      ),
      ...Array.from({ length: 20 }, () =>
        asEntryLine({ mech: 'ehmpathy.mechanic.check', at, cpu: 5, wall: 10 }),
      ),
    ],
  });
  const roleDir = join(repo.path, '.agent', 'repo=ehmpathy', 'role=mechanic');
  mkdirSync(roleDir, { recursive: true });
  writeFileSync(
    join(roleDir, 'mech.yml'),
    [
      'hook:',
      '  guard:',
      '    on: onTool Bash',
      '    run: bash hooks/guard.sh',
      '    cost:',
      '      pute:',
      '        cpu: 40',
      '      time:',
      '        wall: 100',
      '  check:',
      '    on: onTool Write',
      '    run: bash hooks/check.sh',
      '    cost:',
      '      pute:',
      '        cpu: 40',
      '      time:',
      '        wall: 100',
      '  spare:',
      '    on: onTool Edit',
      '    run: bash hooks/spare.sh',
      '',
    ].join('\n'),
  );
  const asManifestLine = (input: { matcher: string; command: string }) =>
    ['PreToolUse', input.matcher, '10', 'repo=ehmpathy/role=mechanic', 'shell', '', '', '', input.command, 'before'].join(SEP);
  writeFileSync(
    join(repo.path, '.claude', 'hooks.dispatch.manifest'),
    [
      `# rhachet hooks.dispatch manifest v1 — written by \`rhx init --hooks\`; fields split by \\x1f`,
      asManifestLine({ matcher: 'Bash', command: 'bash hooks/guard.sh' }),
      asManifestLine({ matcher: 'Write|Edit', command: 'bash hooks/check.sh' }),
      asManifestLine({ matcher: '*', command: 'bash hooks/unpriced.sh' }),
      '',
    ].join('\n'),
  );
  return repo;
};

describe('rhachet roles mech cost', () => {
  given('[case1] a seat with two wired hooks, one over its line, and one idle hook (vision case=5 [t0])', () => {
    const repo = useBeforeAll(async () => genCostRepo());
    const env = {
      ...ENV,
      RHACHET_QUARANTINE_DIR: undefined,
      CLAUDE_PROJECT_DIR: undefined,
      CLAUDE_CONFIG_DIR: undefined,
    };

    when('[t0] roles mech cost', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({ args: ['roles', 'mech', 'cost'], cwd: repo.path, env }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('the role names what it runs, what idles, and the one over its line', () => {
        expect(result.stdout).toContain('ehmpathy/mechanic');
        expect(result.stdout).toContain('run = 2 · idle = 1');
        expect(result.stdout).toContain('over = 1 · measured = 2');
      });

      then('each tool names the rules it meets and the processes it starts', () => {
        expect(result.stdout).toContain('PreToolUse * = 1 rule (live 1, quarantined 0) · starts 1');
        expect(result.stdout).toContain('PreToolUse Bash = 2 rules (live 2, quarantined 0) · starts 2');
        expect(result.stdout).toContain('PreToolUse Edit = 2 rules (live 2, quarantined 0) · starts 2');
      });

      then('the readout renders as snapshotted — on STDOUT', () => {
        expect(asSnapshotSafe(result.stdout)).toMatchSnapshot('stdout-cost');
      });
    });

    when('[t1] roles mech cost --output json', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'cost', '--output', 'json'],
          cwd: repo.path,
          env,
        }),
      );

      then('the same figures arrive as one json object', () => {
        expect(result.status).toEqual(0);
        const parsed = JSON.parse(result.stdout) as {
          kind: string;
          hours: number;
          dayFiles: number;
          roles: Array<{ label: string; over: number; measured: number }>;
          events: Array<{ matcher: string; rules: number }>;
        };
        expect(parsed.kind).toEqual('hook');
        expect(parsed.hours).toEqual(72);
        expect(parsed.dayFiles).toEqual(1);
        expect(parsed.roles).toHaveLength(1);
        expect(parsed.roles[0]).toMatchObject({ label: 'ehmpathy/mechanic', over: 1, measured: 2 });
        expect(parsed.events.map((one) => one.matcher)).toEqual(['*', 'Bash', 'Edit', 'Write']);
      });

      then('the json renders as snapshotted — on STDOUT', () => {
        expect(asSnapshotSafe(result.stdout)).toMatchSnapshot('stdout-cost-json');
      });
    });

    when('[t2] roles mech cost --kind crons (a plural reads alike)', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'cost', '--kind', 'crons'],
          cwd: repo.path,
          env,
        }),
      );

      then('no role prices a cron line, and no event renders', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('no role prices a cron line');
        expect(result.stdout).not.toContain('events');
      });

      then('the readout renders as snapshotted — on STDOUT', () => {
        expect(asSnapshotSafe(result.stdout)).toMatchSnapshot('stdout-cost-crons');
      });
    });

    when('[t3] roles mech cost --min-runs 30 (a floor above the runs seen)', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'cost', '--min-runs', '30'],
          cwd: repo.path,
          env,
        }),
      );

      then('the line under the floor is measured, never judged over', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('over = 0 · measured = 2');
      });

      then('the readout renders as snapshotted — on STDOUT', () => {
        expect(asSnapshotSafe(result.stdout)).toMatchSnapshot('stdout-cost-min-runs');
      });
    });

    when('[t4] roles mech cost --kind tool (no section of mech.yml)', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'cost', '--kind', 'tool'],
          cwd: repo.path,
          env,
          logOnError: false,
        }),
      );

      then('it refuses with exit 2 and names the kinds', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('--kind must be one of hook, cron, daemon, skill');
        expect(result.stderr).toContain('[args] roles,mech,cost,--kind,tool');
      });

      then('the refusal renders as snapshotted — on STDERR', () => {
        expect(asSnapshotSafe(result.stderr)).toMatchSnapshot('stderr-cost-kind-tool');
      });
    });
  });
});

/**
 * .what = a seat with three priced hooks and real hook files, plus a corpus of payloads
 * .note = forbid-planmode is a deny line on EnterPlanMode; forbid-readme fits every README;
 *   forbid-shout fits only docs/README, so it skips a root README its stock hook refuses
 */
const genMeasureRepo = async () => {
  const repo = await genMechRepo({ entries: null, recordText: `${MECH_RECORD_HEAD}\n` });
  const roleDir = join(repo.path, '.agent', 'repo=ehmpathy', 'role=mechanic');
  const hooksDir = join(repo.path, 'hooks');
  mkdirSync(roleDir, { recursive: true });
  mkdirSync(hooksDir, { recursive: true });
  writeFileSync(
    join(roleDir, 'mech.yml'),
    [
      'hook:',
      '  forbid-planmode:',
      '    on: onTool EnterPlanMode',
      '    run: bash hooks/forbid-planmode.sh',
      "    deny: 'plan mode is forbidden here'",
      '  forbid-readme:',
      '    on: onTool Write',
      '    run: bash hooks/forbid-readme.sh',
      "    fits: 'README'",
      '  forbid-shout:',
      '    on: onTool Write',
      '    run: bash hooks/forbid-shout.sh',
      "    fits: 'docs/README'",
      '',
    ].join('\n'),
  );
  const refuseReadme = [
    'payload="$(cat)"',
    'if [[ "$payload" == *README* ]]; then echo "no shouted readme" >&2; exit 2; fi',
    'exit 0',
    '',
  ].join('\n');
  writeFileSync(join(hooksDir, 'forbid-readme.sh'), refuseReadme);
  writeFileSync(join(hooksDir, 'forbid-shout.sh'), refuseReadme);
  writeFileSync(
    join(hooksDir, 'forbid-planmode.sh'),
    'cat > /dev/null\necho "plan mode is forbidden here" >&2\nexit 2\n',
  );
  const asManifestLine = (input: { matcher: string; file: string }) =>
    ['PreToolUse', input.matcher, '10', 'repo=ehmpathy/role=mechanic', 'shell', `hooks/${input.file}`, '', '', `bash hooks/${input.file}`, 'before'].join(SEP);
  writeFileSync(
    join(repo.path, '.claude', 'hooks.dispatch.manifest'),
    [
      `# rhachet hooks.dispatch manifest v1 — written by \`rhx init --hooks\`; fields split by \\x1f`,
      asManifestLine({ matcher: 'EnterPlanMode', file: 'forbid-planmode.sh' }),
      asManifestLine({ matcher: 'Write|Edit', file: 'forbid-readme.sh' }),
      asManifestLine({ matcher: 'Write|Edit', file: 'forbid-shout.sh' }),
      '',
    ].join('\n'),
  );

  // one corpus of payloads, by tool
  const asPayload = (input: { tool: string; toolInput: object }) =>
    JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: input.tool, tool_input: input.toolInput });
  const corpus = {
    'EnterPlanMode/enter.json': asPayload({ tool: 'EnterPlanMode', toolInput: {} }),
    'Write/readme.json': asPayload({ tool: 'Write', toolInput: { file_path: 'README.md' } }),
    'Write/notes.json': asPayload({ tool: 'Write', toolInput: { file_path: 'notes.md' } }),
    'Bash/pwd.json': asPayload({ tool: 'Bash', toolInput: { command: 'pwd' } }),
  };
  Object.entries(corpus).forEach(([name, text]) => {
    mkdirSync(join(repo.path, 'corpus', name.split('/')[0]!), { recursive: true });
    writeFileSync(join(repo.path, 'corpus', name), text);
  });
  return repo;
};

describe('rhachet roles mech measure', () => {
  given('[case1] a seat with a deny line, a fits line, and a fits too narrow for its hook', () => {
    const repo = useBeforeAll(async () => genMeasureRepo());
    const env = { ...ENV, CLAUDE_PROJECT_DIR: undefined, CLAUDE_CONFIG_DIR: undefined };
    const run = (args: string[]) =>
      invokeRhachetCliBinary({
        args: ['roles', 'mech', 'measure', ...args],
        cwd: repo.path,
        env,
        logOnError: false,
      });

    when('[t0] measure --hook forbid-planmode (a deny line, by its short name)', () => {
      const result = useBeforeAll(async () => run(['--hook', 'forbid-planmode', '--corpus', 'corpus', '--runs', '2']));

      then('exit 0, cast to the full key', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('hook = ehmpathy.mechanic.forbid-planmode');
      });

      then('every verdict matches; the deny block carries the stock text', () => {
        expect(result.stdout).toContain('payloads = 4 (1 fit, 3 misfit)');
        expect(result.stdout).toContain(
          '4 of 4 verdicts match the stock twin (1 blocked, 1 of them with the same text; 3 allowed)',
        );
      });

      then('the fit is a deny with no process, the misfits skipped by the matcher', () => {
        expect(result.stdout).toMatch(/fit = cpu \d+ ms · wall \d+ ms \(stock \d+ · \d+\) · deny text, no process/);
        expect(result.stdout).toMatch(/misfit = cpu \d+ ms · wall \d+ ms \(stock \d+ · \d+\) · the matcher skips it/);
      });

      then('the measure renders as snapshotted — on STDOUT', () => {
        expect(asMasked(result.stdout)).toMatchSnapshot('stdout-measure-hook');
      });
    });

    when('[t1] measure --hook forbid-readme (a fits that covers every stock refusal)', () => {
      const result = useBeforeAll(async () => run(['--hook', 'forbid-readme', '--corpus', 'corpus', '--runs', '1']));

      then('exit 0: the readme runs the hook, notes is skipped by its fits', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('payloads = 4 (1 fit, 3 misfit)');
        expect(result.stdout).toContain('4 of 4 verdicts match the stock twin');
        expect(result.stdout).toMatch(/misfit = .*its fits skip it/);
      });

      then('the measure renders as snapshotted — on STDOUT', () => {
        expect(asMasked(result.stdout)).toMatchSnapshot('stdout-measure-readme');
      });
    });

    when('[t1b] measure --hook forbid-planmode --output json', () => {
      const result = useBeforeAll(async () =>
        run(['--hook', 'forbid-planmode', '--corpus', 'corpus', '--runs', '2', '--output', 'json']),
      );

      then('the key, runs, parity, and each payload arrive as one json object', () => {
        expect(result.status).toEqual(0);
        expect(result.stderr).toEqual('');
        const parsed = JSON.parse(result.stdout);
        expect(Object.keys(parsed).sort()).toEqual(['cases', 'corpus', 'isParity', 'key', 'runs']);
        expect(parsed.key).toEqual('ehmpathy.mechanic.forbid-planmode');
        expect(parsed.runs).toEqual(2);
        expect(parsed.isParity).toEqual(true);
        expect(Array.isArray(parsed.cases)).toEqual(true);
        expect(parsed.cases).toHaveLength(4);
        expect(
          Array.from(parsed.cases, (one: { name: string }) => one.name),
        ).toEqual([
          'Bash/pwd.json',
          'EnterPlanMode/enter.json',
          'Write/notes.json',
          'Write/readme.json',
        ]);
        parsed.cases.forEach(
          (one: { stock: unknown[]; fast: unknown[] }) => {
            expect(one.stock).toHaveLength(2);
            expect(one.fast).toHaveLength(2);
          },
        );
        // the deny line answers at the dispatcher with no process; its stock twin runs the hook
        const plan = parsed.cases[1];
        expect(plan.stock[0]).toMatchObject({ verdict: 'blocked', exit: 2, path: 'ran' });
        expect(plan.fast[0]).toMatchObject({
          verdict: 'blocked',
          exit: 2,
          text: 'plan mode is forbidden here',
          path: 'deny',
        });
        expect(Object.keys(plan.fast[0]).sort()).toEqual(['cpu', 'exit', 'path', 'text', 'verdict', 'wall']);
        expect(typeof plan.fast[0].cpu.milliseconds).toEqual('number');
        expect(typeof plan.fast[0].wall.milliseconds).toEqual('number');
      });

      then('the contract renders as snapshotted — on STDOUT', () => {
        expect(
          asMasked(result.stdout)
            .replace(/"corpus": "[^"]+"/, '"corpus": "<corpus>"')
            .replace(
              /"(cpu|wall)": \{(\s*)"milliseconds": [\d.]+/g,
              '"$1": {$2"milliseconds": <n>',
            ),
        ).toMatchSnapshot('stdout-measure-json');
      });
    });

    when('[t2] measure --hook forbid-shout (a fits too narrow: a root README skips)', () => {
      const result = useBeforeAll(async () => run(['--hook', 'forbid-shout', '--corpus', 'corpus', '--runs', '1']));

      then('exit 2, and stderr names the payload, both verdicts, and the fix', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain(
          '✋ ConstraintError: the prefiltered hook disagrees with its stock twin on 1 of 4 payloads',
        );
        expect(result.stderr).toContain('payload = Write {"file_path":"README.md"}');
        expect(result.stderr).toContain('stock = blocked · prefiltered = skipped (its fits skip it)');
        expect(result.stderr).toContain(
          'fix: widen the fits: regex of its mech.yml line so every stock refusal fits it',
        );
      });

      then('the refusal renders as snapshotted — on STDERR', () => {
        expect(asSnapshotSafe(result.stderr)).toMatchSnapshot('stderr-measure-mismatch');
      });
    });

    when('[t3] measure --hook forbid-planmode with no corpus beside its mech.yml', () => {
      const result = useBeforeAll(async () => run(['--hook', 'forbid-planmode']));

      then('exit 2, and the refusal names the corpus dir and how to fill it', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('no payload to measure `ehmpathy.mechanic.forbid-planmode` against');
        expect(result.stderr).toContain('.agent/repo=ehmpathy/role=mechanic/.corpus/forbid-planmode');
        expect(result.stderr).toContain('[args] roles,mech,measure,--hook,forbid-planmode');
      });

      then('the refusal renders as snapshotted — on STDERR', () => {
        expect(asSnapshotSafe(result.stderr)).toMatchSnapshot('stderr-measure-no-corpus');
      });
    });

    when('[t4] measure --hook forbid-plnmode (a typo)', () => {
      const result = useBeforeAll(async () => run(['--hook', 'forbid-plnmode', '--corpus', 'corpus']));

      then('exit 2, and the refusal names the nearest wired keys', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('no wired hook is named `forbid-plnmode`');
        expect(result.stderr).toContain('ehmpathy.mechanic.forbid-planmode');
        expect(result.stderr).toContain(
          '[args] roles,mech,measure,--hook,forbid-plnmode,--corpus,corpus',
        );
      });

      then('the refusal renders as snapshotted — on STDERR', () => {
        expect(asSnapshotSafe(result.stderr)).toMatchSnapshot('stderr-measure-typo');
      });
    });
  });
});