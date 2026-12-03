import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { genTempDir, given, then, useBeforeAll, useThen, when } from 'test-fns';

import { asCliErrorFrameFromOutput } from '@/blackbox/.test/infra/asCliErrorReadouts';
import { asSummaryBlock } from '@/blackbox/.test/infra/asSummaryBlock';
import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import { getOneFixturePrepareRhachet } from '@/blackbox/.test/infra/getOneFixturePrepareRhachet';
import { invokeRhachetCliBinary } from '@/blackbox/.test/infra/invokeRhachetCliBinary';
import {
  getOneIsRoleLinked,
  setupRoleFixtureRepo,
} from '@/blackbox/.test/infra/roleFixtureRepo';
import { setFixturePrepareRhachet } from '@/blackbox/.test/infra/setFixturePrepareRhachet';

describe('rhx', () => {
  given('[case1] repo with skills', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-skills' }),
    );

    when('[t0] rhx say-hello', () => {
      const rhxResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['say-hello'],
          cwd: repo.path,
        }),
      );
      const rhachetResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['run', '--skill', 'say-hello'],
          cwd: repo.path,
        }),
      );

      then('rhx exits with status 0', () => {
        expect(rhxResult.status).toEqual(0);
      });

      then('rhx output matches rhachet run --skill output', () => {
        expect(rhxResult.stdout).toEqual(rhachetResult.stdout);
      });

      then('rhx exit code matches rhachet run --skill exit code', () => {
        expect(rhxResult.status).toEqual(rhachetResult.status);
      });
    });

    when('[t1] rhx say-hello with positional arg', () => {
      const rhxResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['say-hello', 'claude'],
          cwd: repo.path,
        }),
      );
      const rhachetResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['run', '--skill', 'say-hello', 'claude'],
          cwd: repo.path,
        }),
      );

      then('rhx exits with status 0', () => {
        expect(rhxResult.status).toEqual(0);
      });

      then('rhx output matches rhachet run --skill output', () => {
        expect(rhxResult.stdout).toEqual(rhachetResult.stdout);
      });
    });

    when('[t2] rhx nonexistent', () => {
      const rhxResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['nonexistent'],
          cwd: repo.path,
          logOnError: false,
        }),
      );
      const rhachetResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['run', '--skill', 'nonexistent'],
          cwd: repo.path,
          logOnError: false,
        }),
      );

      then('rhx exits with non-zero status', () => {
        expect(rhxResult.status).not.toEqual(0);
      });

      then('rhx stderr contains error message', () => {
        expect(rhxResult.stderr).toContain('nonexistent');
      });

      then('rhx exit code matches rhachet run --skill exit code', () => {
        expect(rhxResult.status).toEqual(rhachetResult.status);
      });
    });

    when('[t3] rhx echo-args with multiple args', () => {
      const rhxResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['echo-args', 'foo', 'bar', 'baz'],
          cwd: repo.path,
        }),
      );
      const rhachetResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['run', '--skill', 'echo-args', 'foo', 'bar', 'baz'],
          cwd: repo.path,
        }),
      );

      then('rhx exits with status 0', () => {
        expect(rhxResult.status).toEqual(0);
      });

      then('rhx output matches rhachet run --skill output', () => {
        expect(rhxResult.stdout).toEqual(rhachetResult.stdout);
      });
    });
  });

  given('[case2] repo with exit-code skill', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-skills' }),
    );

    when('[t0] rhx exit-code --code 0', () => {
      const rhxResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['exit-code', '--code', '0'],
          cwd: repo.path,
        }),
      );

      then('rhx exits with status 0', () => {
        expect(rhxResult.status).toEqual(0);
      });
    });

    when('[t1] rhx exit-code --code 7', () => {
      const rhxResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['exit-code', '--code', '7'],
          cwd: repo.path,
          logOnError: false,
        }),
      );
      const rhachetResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['run', '--skill', 'exit-code', '--code', '7'],
          cwd: repo.path,
          logOnError: false,
        }),
      );

      then('rhx exit code matches rhachet run --skill exit code', () => {
        expect(rhxResult.status).toEqual(rhachetResult.status);
      });

      then('rhx preserves original exit code', () => {
        expect(rhxResult.status).toEqual(7);
      });
    });
  });

  given('[case3] stacked flags passthrough', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-skills' }),
    );

    when('[t0] rhx echo-args with repeated --flag', () => {
      const rhxResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['echo-args', '--flag', 'A', '--flag', 'B'],
          cwd: repo.path,
        }),
      );

      then('rhx exits with status 0', () => {
        expect(rhxResult.status).toEqual(0);
      });

      then('both flags reach the skill', () => {
        // echo-args outputs: "args: --flag A --flag B"
        expect(rhxResult.stdout).toContain('--flag A');
        expect(rhxResult.stdout).toContain('--flag B');
      });

      then('flags are in correct order', () => {
        const stdout = rhxResult.stdout;
        const flagAIndex = stdout.indexOf('--flag A');
        const flagBIndex = stdout.indexOf('--flag B');
        expect(flagAIndex).toBeLessThan(flagBIndex);
      });
    });

    when('[t1] rhx echo-args with stacked --scope (real usecase)', () => {
      const rhxResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['echo-args', '--scope', 'invoice', '--scope', 'name://should create'],
          cwd: repo.path,
        }),
      );

      then('rhx exits with status 0', () => {
        expect(rhxResult.status).toEqual(0);
      });

      then('both scopes reach the skill', () => {
        expect(rhxResult.stdout).toContain('--scope invoice');
        expect(rhxResult.stdout).toContain('--scope name://should create');
      });
    });
  });

  given('[case4] rhx upgrade short-circuit', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'minimal' }),
    );

    when('[t0] rhx upgrade --help', () => {
      const rhxResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['upgrade', '--help'],
          cwd: repo.path,
        }),
      );
      const rhachetResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['upgrade', '--help'],
          cwd: repo.path,
        }),
      );

      then('rhx exits with status 0', () => {
        expect(rhxResult.status).toEqual(0);
      });

      then('rhx output matches rhachet upgrade output', () => {
        expect(rhxResult.stdout).toEqual(rhachetResult.stdout);
      });

      then('rhx exit code matches rhachet upgrade exit code', () => {
        expect(rhxResult.status).toEqual(rhachetResult.status);
      });

      then('stdout contains --self option (confirms upgrade command)', () => {
        expect(rhxResult.stdout).toContain('--self');
      });

      then('stdout contains --roles option (confirms upgrade command)', () => {
        expect(rhxResult.stdout).toContain('--roles');
      });
    });

    when('[t1] rhx upgrade (without args)', () => {
      const rhxResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['upgrade'],
          cwd: repo.path,
          logOnError: false,
        }),
      );
      const rhachetResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['upgrade'],
          cwd: repo.path,
          logOnError: false,
        }),
      );

      then('does NOT fail with "skill not found" error', () => {
        // if rhx upgrade went through skill path, it would fail with "not found"
        // since there's no skill called "upgrade"
        expect(rhxResult.stderr).not.toContain('not found');
        expect(rhxResult.stderr).not.toContain('skill');
      });

      then('rhx output matches rhachet upgrade output', () => {
        expect(rhxResult.stdout).toEqual(rhachetResult.stdout);
      });

      then('rhx exit code matches rhachet upgrade exit code', () => {
        expect(rhxResult.status).toEqual(rhachetResult.status);
      });
    });
  });

  // the `rhx init` bare-sigil alias: a front `+role`/`-role` on `rhx init`
  // expands to `run init --keys --hooks --roles <tokens>`, so a bare sigil
  // enrolls a ready-to-use role (symlink + keyrack manifest + brain hooks) in
  // one command. explicit flags, bare absolute names, and help must NOT expand.
  //
  // .markers = stdout `🔑 keyrack init` proves --keys was injected; stdout
  //   `🔭 search for linked roles with hooks` proves --hooks was injected.
  given('[case5] rhx init bare-sigil alias', () => {
    when('[t0] `rhx init +architect` (x1 fresh bare add)', () => {
      const testDir = genTempDir({ slug: 'rhx-init-alias-add' });
      beforeAll(() => setupRoleFixtureRepo({ dir: testDir }));

      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['init', '+architect'],
          cwd: testDir,
        }),
      );

      then('architect is linked (routed to init, not the skill proxy)', () => {
        expect(run.status).toEqual(0);
        expect(getOneIsRoleLinked({ dir: testDir, role: 'architect' })).toEqual(true);
      });

      then('--keys was injected (keyrack init ran)', () => {
        expect(run.stdout).toContain('🔑 keyrack init');
      });

      then('--hooks was injected (hook sync ran)', () => {
        expect(run.stdout).toContain('search for linked roles with hooks');
      });

      then('the alias success-path summary matches snapshot', () => {
        // snap the deterministic incremental summary (+ the keys block and the hook
        // search the alias adds) so the proxy's routed output is locked for drift
        // detection. architect declares no hooks, so the hook sync finds none here;
        // [t0.1] proves the alias applies hooks for a role that declares them
        const summary = asSummaryBlock({ stdout: run.stdout, dir: testDir });
        expect(summary).toContain('🔧 init roles (incremental)');
        expect(summary).toMatchSnapshot();
      });
    });

    when('[t0.1] `rhx init +tester` (bare add, a role that declares hooks)', () => {
      // the alias injects --keys, and keyrack init reads the org from package.json
      const repo = useBeforeAll(async () => {
        const fixture = await genTestTempRepo({ fixture: 'with-role-hooks' });
        const packagePath = join(fixture.path, 'package.json');
        const packageJson = JSON.parse(readFileSync(packagePath, 'utf-8'));
        writeFileSync(
          packagePath,
          JSON.stringify({ ...packageJson, organization: 'ehmpathy' }, null, 2),
        );
        return fixture;
      });

      // a fresh HOME, so no grove arrow carries a write into the host's settings
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['init', '+tester'],
          cwd: repo.path,
          env: { HOME: genTempDir({ slug: 'rhx-init-alias-hooks-home' }) },
        }),
      );

      then('tester is linked', () => {
        expect(run.status).toEqual(0);
        expect(run.stdout).toContain('repo=test/role=tester');
      });

      then('the alias applied the role hooks to the brain settings', () => {
        expect(run.stdout).toContain('search for linked roles with hooks');
        const config = JSON.parse(
          readFileSync(
            join(repo.path, '.claude', 'settings.of.repo.json'),
            'utf-8',
          ),
        ) as { hooks?: Record<string, unknown> };
        expect(Object.keys(config.hooks ?? {}).length).toBeGreaterThan(0);
      });

      then('the hooks-applied summary matches snapshot', () => {
        const summary = asSummaryBlock({ stdout: run.stdout, dir: repo.path });
        expect(summary).toContain('test/tester → anthropic/claude/code: +3');
        expect(summary).toMatchSnapshot();
      });
    });

    when('[t1] `rhx init --roles +architect` (x2 explicit, no inject)', () => {
      const testDir = genTempDir({ slug: 'rhx-init-alias-explicit' });
      beforeAll(() => setupRoleFixtureRepo({ dir: testDir }));

      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['init', '--roles', '+architect'],
          cwd: testDir,
        }),
      );

      then('architect is linked', () => {
        expect(run.status).toEqual(0);
        expect(getOneIsRoleLinked({ dir: testDir, role: 'architect' })).toEqual(true);
      });

      then('--keys was NOT injected (no keyrack init)', () => {
        expect(run.stdout).not.toContain('🔑 keyrack init');
      });

      then('--hooks was NOT injected (no hook sync)', () => {
        expect(run.stdout).not.toContain('search for linked roles with hooks');
      });
    });

    // .note = the alias auto-injects --hooks, which errors when a linked role
    //   declares hooks for a brain the fixture has no adapter for. so these
    //   remove/multi cases use stub roles (architect, ergonomist) that declare
    //   no hooks — the alias route is what's under test, not brain adapters.
    when('[t2] `rhx init -ergonomist` (x3 remove bare sigil)', () => {
      const testDir = genTempDir({ slug: 'rhx-init-alias-remove' });
      beforeAll(() => {
        setupRoleFixtureRepo({ dir: testDir });
        invokeRhachetCliBinary({
          args: ['init', '--roles', 'architect', 'ergonomist'],
          cwd: testDir,
        });
      });

      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['init', '-ergonomist'],
          cwd: testDir,
        }),
      );

      then('ergonomist is removed, architect untouched', () => {
        expect(run.status).toEqual(0);
        expect(getOneIsRoleLinked({ dir: testDir, role: 'ergonomist' })).toEqual(
          false,
        );
        expect(getOneIsRoleLinked({ dir: testDir, role: 'architect' })).toEqual(true);
      });

      then('the alias remove-path summary matches snapshot', () => {
        // the remove-sigil path also routes through the alias (+keys +hooks); snap
        // its deterministic summary so the proxy's remove output is drift-locked
        expect(
          asSummaryBlock({ stdout: run.stdout, dir: testDir }),
        ).toMatchSnapshot();
      });
    });

    when('[t2.1] `rhx init -ergonomist` with a prepare:rhachet replay (🔴 inventory case=1)', () => {
      const testDir = genTempDir({ slug: 'rhx-init-alias-remove-prepare' });
      beforeAll(() => {
        setupRoleFixtureRepo({ dir: testDir });
        invokeRhachetCliBinary({
          args: ['init', '--roles', 'architect', 'ergonomist'],
          cwd: testDir,
        });
        setFixturePrepareRhachet({
          dir: testDir,
          command: 'rhachet init --hooks --roles architect ergonomist',
        });
      });

      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['init', '-ergonomist'],
          cwd: testDir,
        }),
      );

      then('ergonomist leaves the replay; architect and --hooks stay', () => {
        // the critical clamp, via the bare-sigil alias a human actually types
        expect(run.status).toEqual(0);
        expect(getOneFixturePrepareRhachet({ dir: testDir })).toEqual(
          'rhachet init --hooks --roles architect',
        );
      });

      then('the alias remove-path summary, with its replay row, matches snapshot', () => {
        // the `↻ [updated] scripts["prepare:rhachet"]` row is a new output variant;
        //   the snapshot locks its glyph, indent and order via the alias a human types
        expect(run.stdout).toContain('↻ [updated] scripts["prepare:rhachet"]');
        expect(
          asSummaryBlock({ stdout: run.stdout, dir: testDir }),
        ).toMatchSnapshot();
      });
    });

    when('[t3] `rhx init +architect -ergonomist` (x4 multi-sigil)', () => {
      const testDir = genTempDir({ slug: 'rhx-init-alias-multi' });
      beforeAll(() => {
        setupRoleFixtureRepo({ dir: testDir });
        invokeRhachetCliBinary({
          args: ['init', '--roles', 'ergonomist'],
          cwd: testDir,
        });
      });

      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['init', '+architect', '-ergonomist'],
          cwd: testDir,
        }),
      );

      then('architect added, ergonomist removed', () => {
        expect(run.status).toEqual(0);
        expect(getOneIsRoleLinked({ dir: testDir, role: 'architect' })).toEqual(true);
        expect(getOneIsRoleLinked({ dir: testDir, role: 'ergonomist' })).toEqual(
          false,
        );
      });

      then('--keys and --hooks were injected once', () => {
        expect(run.stdout).toContain('🔑 keyrack init');
        expect(run.stdout).toContain('search for linked roles with hooks');
      });
    });

    when('[t4] `rhx init architect ergonomist` (x5 bare absolute names)', () => {
      const testDir = genTempDir({ slug: 'rhx-init-alias-absolute' });
      beforeAll(() => setupRoleFixtureRepo({ dir: testDir }));

      // bare absolute names carry no recognized flag, so the alias expands them
      // to `run init --keys --hooks --roles architect ergonomist` — the absolute
      // form that replaces the set. mode select is flag-driven: tokens-only tail
      // (bare names or sigils) => alias mode; a recognized flag => passthrough.
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['init', 'architect', 'ergonomist'],
          cwd: testDir,
        }),
      );

      then('both roles are linked (absolute set via the alias)', () => {
        expect(run.status).toEqual(0);
        expect(getOneIsRoleLinked({ dir: testDir, role: 'architect' })).toEqual(true);
        expect(getOneIsRoleLinked({ dir: testDir, role: 'ergonomist' })).toEqual(
          true,
        );
      });

      then('--keys and --hooks were injected (ready-to-use)', () => {
        expect(run.stdout).toContain('🔑 keyrack init');
        expect(run.stdout).toContain('search for linked roles with hooks');
      });
    });

    when('[t5] `rhx init --help` (x6 help not mistaken for sigil)', () => {
      const testDir = genTempDir({ slug: 'rhx-init-alias-help' });
      beforeAll(() => setupRoleFixtureRepo({ dir: testDir }));

      const runHelpLong = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['init', '--help'],
          cwd: testDir,
        }),
      );
      const runHelpShort = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['init', '-h'],
          cwd: testDir,
        }),
      );

      then('--help shows init usage, not a keyrack/hook side effect', () => {
        expect(runHelpLong.status).toEqual(0);
        expect(runHelpLong.stdout).toContain('--roles');
        expect(runHelpLong.stdout).not.toContain('🔑 keyrack init');
      });

      then('-h is not read as a remove-sigil', () => {
        expect(runHelpShort.status).toEqual(0);
        expect(runHelpShort.stdout).toContain('--roles');
        expect(runHelpShort.stdout).not.toContain('🔑 keyrack init');
      });

      then('the alias --help output matches snapshot', () => {
        // snap the passthrough help so the alias's help contract is drift-locked
        // (rule.require.contract-snapshot-exhaustiveness: the help variant of the
        // new `rhx init` contract). masked for the temp cwd only; help is static
        const masked = runHelpLong.stdout.split(testDir).join('$TESTDIR');
        expect(masked).toMatchSnapshot();
      });
    });

    // .note = the alias routes errors through unchanged; snap one negative path
    //   so the `rhx init` contract's error variant is drift-locked too
    //   (rule.require.contract-snapshot-exhaustiveness). the availableRoles list
    //   is version-fragile, so redact it, same as init.incremental case7.
    when('[t6] `rhx init +nonesuch` (x7 unknown-role error path)', () => {
      const testDir = genTempDir({ slug: 'rhx-init-alias-error' });
      beforeAll(() => setupRoleFixtureRepo({ dir: testDir }));

      const run = useThen('exits non-zero', () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['init', '+nonesuch'],
          cwd: testDir,
        }),
      );

      then('the alias surfaces the base not-found error', () => {
        expect(run.status).not.toEqual(0);
        expect(run.stderr).toContain('availableRoles');
      });

      then('the alias error block matches snapshot', () => {
        const masked = run.stderr
          .split(testDir)
          .join('$TESTDIR')
          .replace(
            /("availableRoles":\s*)\[[\s\S]*?\]/,
            '$1[ "$AVAILABLE_ROLES" ]',
          )
          // 🚨 the `hint` REPEATS that same roster in prose, so it is redacted too.
          //   redact only the array and the snapshot re-couples to the full linked-role
          //   inventory through the hint — a new role package would then redden an
          //   error-SHAPE clamp that has no stake in the roster
          .replace(/("hint":\s*"available roles: )[^"]*"/, '$1$AVAILABLE_ROLES"');
        expect(masked).toMatchSnapshot();
      });
    });
  });

  // the reach surface (`rhx actor`, `rhx clone`) are top-level commands, NOT
  // skills. the `bin/rhx` proxy must short-circuit them to `run <cmd>` exactly
  // like `enroll`/`upgrade` — otherwise they fall to the default `run --skill`
  // path and fail with "no skill <cmd> found". a `with-skills` fixture makes the
  // hazard real: the skill proxy IS live, so a missed short-circuit lands on it.
  given('[case6] rhx reach-surface short-circuit (actor + clone)', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-skills' }),
    );

    when('[t0] rhx clone --help', () => {
      const rhxResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['clone', '--help'],
          cwd: repo.path,
        }),
      );
      const rhachetResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['clone', '--help'],
          cwd: repo.path,
        }),
      );

      then('does NOT fall to the skill proxy ("no skill found")', () => {
        // pre-fix, `rhx clone` routed to `run --skill clone` and failed with a
        // skill-lookup error; a routed command never mentions a skill lookup
        expect(rhxResult.stderr).not.toContain('no skill');
        expect(rhxResult.stderr).not.toContain('did you');
      });

      then('rhx exits 0 (the clone command was reached)', () => {
        expect(rhxResult.status).toEqual(0);
      });

      then('stdout lists the clone subcommands (list, say, get, whoami)', () => {
        expect(rhxResult.stdout).toContain('list');
        expect(rhxResult.stdout).toContain('say');
        expect(rhxResult.stdout).toContain('get');
        expect(rhxResult.stdout).toContain('whoami');
      });

      then('rhx output matches the routed rhachet clone output', () => {
        expect(rhxResult.stdout).toEqual(rhachetResult.stdout);
      });
    });

    when('[t1] rhx actor --help', () => {
      const rhxResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['actor', '--help'],
          cwd: repo.path,
        }),
      );
      const rhachetResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['actor', '--help'],
          cwd: repo.path,
        }),
      );

      then('does NOT fall to the skill proxy ("no skill found")', () => {
        expect(rhxResult.stderr).not.toContain('no skill');
        expect(rhxResult.stderr).not.toContain('did you');
      });

      then('rhx exits 0 (the actor command was reached)', () => {
        expect(rhxResult.status).toEqual(0);
      });

      then('stdout lists the actor list subcommand', () => {
        expect(rhxResult.stdout).toContain('list');
      });

      then('rhx output matches the routed rhachet actor output', () => {
        expect(rhxResult.stdout).toEqual(rhachetResult.stdout);
      });
    });
  });

  /**
   * 🚨 THE CLAMP for a caller typo reported as a SERVER fault.
   *
   *   `update` is a stub that exists to redirect a human to `upgrade`. it used to render
   *   its own line with the `⛈️` mood glyph and `process.exit(1)` — so a typo, which only
   *   the caller can amend, exited with the code that means "ours to repair", through a
   *   render no other cli error uses.
   *
   *   the stub had NO coverage at all, at any tier, before this case.
   *
   * .the mutation that reddens this = restore the hand-rolled `console.error('⛈️ …')` +
   *   `process.exit(1)`. `[t0]` goes red on the exit code, `[t1]` on the glyph.
   */
  given('[case7] the `update` stub, which exists only to redirect', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'minimal' }),
    );

    when('[t0] a human types `update` rather than `upgrade`', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['update'],
          cwd: repo.path,
          logOnError: false,
        }),
      );

      then('it exits 2 — the CALLER amends a typo, never us', () => {
        // 🚨 `toEqual(2)`, never `not.toEqual(0)`: exit 1 would pass a
        //   `not.toEqual(0)` while it reported the wrong owner, which is the
        //   whole defect (`rule.require.exit-code-semantics`)
        expect(result.status).toEqual(2);
      });

      then('it renders the ✋ frame, never the forbidden ⛈️ mood glyph', () => {
        // `rule.prefer.emoji-language` forbids ⛈️ outright — a fault is caller-owned
        // or server-owned, never a mood
        expect(result.stderr).not.toContain('⛈️');
        expect(result.stderr).toContain('✋ ConstraintError');
      });

      then('the hint names the command that WORKS', () => {
        // `rule.require.errors-name-the-fix` — the whole point of the stub
        expect(result.stderr).toContain('rhachet upgrade');
      });

      then('the frame matches snapshot', () => {
        // ⚠️ the shared frame READOUT, never the raw stderr — a raw snapshot would pin
        //   the `[args]` trailer and any chrome around it, and the subject here is the
        //   frame `asCliErrorFrame` renders (`rule.require.shared-test-fixtures`)
        expect(
          asCliErrorFrameFromOutput({ output: result.stderr }),
        ).toMatchSnapshot();
      });
    });
  });
});
