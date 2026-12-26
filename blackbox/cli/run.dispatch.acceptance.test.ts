import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';

/**
 * .what = acceptance tests for the two shell dispatchers — `bin/run`'s fast-path routing
 *         table, and `bin/rhx`'s short-circuit table
 * .why = a roles subcommand is registered on both the bun and jit entries, so a lost route
 *   falls through to jit and still works, only slower; the table is the contract
 */
describe('shell dispatch', () => {
  const PATH_BIN = resolve(__dirname, '../../bin');

  given('[case1] the roles fast-path routing table', () => {
    // a plain sync read: a `useBeforeAll` proxy does not coerce to a string inside a regex
    const dispatcher = readFileSync(resolve(PATH_BIN, 'run'), 'utf-8');

    when('[t0] read', () => {
      then('every fast-path roles subcommand is routed to run.bun', () => {
        // pin the dispatcher's roles route table
        const [, caseRoles] =
          /roles\)\s*\n\s*case "\$2" in\s*\n\s*([^)]+)\)/.exec(dispatcher) ?? [];
        expect(caseRoles).toBeDefined();
        expect(
          caseRoles!
            .split('|')
            .map((one) => one.trim())
            .sort(),
        ).toEqual(['boot', 'cost']);
      });

      then('the same two verbs are routed as TOP-LEVEL aliases', () => {
        // the alias set and the fast-path set are the same two verbs
        const [, caseAlias] =
          /\n\s{2}([a-z|]+)\)\s*\n\s*# the short alias/.exec(dispatcher) ?? [];
        expect(caseAlias).toBeDefined();
        expect(
          caseAlias!
            .split('|')
            .map((one) => one.trim())
            .sort(),
        ).toEqual(['boot', 'cost']);
      });
    });
  });

  given('[case2] the bun binary the route points at', () => {
    when('[t0] run.bun roles cost --help', () => {
      const result = useBeforeAll(async () =>
        spawnSync(resolve(PATH_BIN, 'run.bun'), ['roles', 'cost', '--help'], {
          encoding: 'utf-8',
        }),
      );

      then('it serves the command — the route leads somewhere real', () => {
        // .note = `run.bun` defers to jit for any command it does not know, so exit 0 alone
        //   does not prove the bun entry served it — the next assertion does
        expect(result.status).toEqual(0);
      });

      then('it is the BUN entry that answered, not a jit fallthrough', () => {
        // the bun roles entry (`invoke.bun.entry.roles.ts`) describes one command; jit, the whole cli
        expect(result.stdout).toContain('roles cost');
        expect(result.stdout).not.toContain('weave threads');
      });

      then('the help render matches its snapshot', () => {
        // .readout = `asSnapshotSafe` over raw STDOUT; pins the help text itself
        expect(asSnapshotSafe(result.stdout)).toMatchSnapshot(
          'stdout-run-bun-roles-cost-help',
        );
      });
    });

    when('[t1] run.bun roles boot --help', () => {
      const result = useBeforeAll(async () =>
        spawnSync(resolve(PATH_BIN, 'run.bun'), ['roles', 'boot', '--help'], {
          encoding: 'utf-8',
        }),
      );

      then('it serves the command from the bun entry', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('roles boot');
        expect(result.stdout).not.toContain('weave threads');
      });

      then('it lists every option a caller may pass', () => {
        // the option contract this behavior changed: --manifest/--what, --subject, --if-present
        expect(result.stdout).toContain('--manifest, --what <path>');
        expect(result.stdout).toContain('--subject <slugs>');
        expect(result.stdout).toContain('--if-present');
      });

      then('the help render matches its snapshot', () => {
        // .readout = `asSnapshotSafe` over raw STDOUT; pins the help text itself
        expect(asSnapshotSafe(result.stdout)).toMatchSnapshot(
          'stdout-run-bun-roles-boot-help',
        );
      });
    });
  });

  /**
   * .what = `rhx` proxies all it does not short-circuit to `run --skill`, so `boot` and `cost`
   *   need their own routes
   * .why = the over-budget halt names `rhx cost` as its remedy (`rule.require.errors-name-the-fix`)
   */
  given('[case3] the rhx alias table', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-registry' }),
    );

    when('[t0] rhx boot --repo .this --role any', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['boot', '--repo', '.this', '--role', 'any'],
          cwd: repo.path,
        }),
      );

      then('it reaches roles boot, rather than a skill lookup', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('<stats>');
        expect(result.stderr).not.toContain('no skill');
      });

      then('the alias renders as snapshotted — on STDOUT', () => {
        // .readout = `asSnapshotSafe` over raw STDOUT — no error-readout wrapper
        expect(asSnapshotSafe(result.stdout)).toMatchSnapshot(
          'stdout-rhx-boot-alias',
        );
      });
    });

    when('[t1] rhx cost --repo .this --role any', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['cost', '--repo', '.this', '--role', 'any'],
          cwd: repo.path,
        }),
      );

      then('it reaches roles cost, rather than a skill lookup', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('where the tokens go');
        expect(result.stderr).not.toContain('no skill');
      });

      then('the alias renders as snapshotted — on STDOUT', () => {
        // .readout = `asSnapshotSafe` over raw STDOUT — no error-readout wrapper
        expect(asSnapshotSafe(result.stdout)).toMatchSnapshot(
          'stdout-rhx-cost-alias',
        );
      });
    });

    when('[t2] the long form, for comparison', () => {
      const resultAlias = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['cost', '--repo', '.this', '--role', 'any'],
          cwd: repo.path,
        }),
      );
      const resultLong = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'cost', '--repo', '.this', '--role', 'any'],
          cwd: repo.path,
        }),
      );

      then('the alias and the long form emit ONE identical render', () => {
        // the alias splices the group back in, so it declares no second contract
        expect(resultAlias.stdout).toEqual(resultLong.stdout);
      });
    });
  });

  /**
   * .what = how `bin/run.bun` reaches the pinned bun, and where it falls to jit
   * .why = the fast path rests on a pinned bun that a package manager may have left half-installed
   *   (a blocked postinstall leaves a stub at `bin/bun.exe`). a fall to jit is correct but slow, so
   *   each cell below pins which side of that line a layout lands on
   * .note = hermetic: a temp `bin/` with a stub bundle and a stub jit, so the answer names which
   *   path ran — `BUNDLE` or `JIT` — rather than infer it from latency
   */
  given('[case4] the pinned bun resolve', () => {
    const PATH_BUN_REAL = resolve(
      dirname(require.resolve('bun/package.json')),
      'bin',
      'bun.exe',
    );
    const PLATFORM_VARIANTS = [
      'bun-linux-x64',
      'bun-linux-x64-baseline',
      'bun-linux-x64-musl',
      'bun-linux-x64-musl-baseline',
      'bun-linux-aarch64',
      'bun-linux-aarch64-musl',
      'bun-darwin-aarch64',
      'bun-darwin-x64',
      'bun-darwin-x64-baseline',
    ];

    // a package layout: `<dir>/bin` holds the dispatcher, `<dir>/node_modules` the bun
    const genLayout = (input: {
      slug: string;
      bundle: boolean;
      bunExe: 'real' | 'stub' | 'absent';
      variant: boolean;
    }): string => {
      const dir = genTempDir({ slug: input.slug });
      mkdirSync(join(dir, 'bin'), { recursive: true });
      copyFileSync(resolve(PATH_BIN, 'run.bun'), join(dir, 'bin', 'run.bun'));
      chmodSync(join(dir, 'bin', 'run.bun'), 0o755);
      writeFileSync(join(dir, 'bin', 'run.jit'), '#!/bin/sh\necho JIT\n', {
        mode: 0o755,
      });
      if (input.bundle)
        writeFileSync(
          join(dir, 'bin', 'run.bun.rhachet-run.js'),
          "console.log('BUNDLE');\n",
        );
      if (input.bunExe !== 'absent') {
        mkdirSync(join(dir, 'node_modules', 'bun', 'bin'), { recursive: true });
        if (input.bunExe === 'real')
          symlinkSync(PATH_BUN_REAL, join(dir, 'node_modules/bun/bin/bun.exe'));
        if (input.bunExe === 'stub')
          writeFileSync(
            join(dir, 'node_modules/bun/bin/bun.exe'),
            '#!/usr/bin/env node\nconsole.error("postinstall did not run");\n',
            { mode: 0o755 },
          );
      }
      if (input.variant)
        for (const variant of PLATFORM_VARIANTS) {
          mkdirSync(join(dir, 'node_modules/@oven', variant, 'bin'), {
            recursive: true,
          });
          symlinkSync(
            PATH_BUN_REAL,
            join(dir, 'node_modules/@oven', variant, 'bin/bun'),
          );
        }
      return dir;
    };
    const runLayout = (dir: string) =>
      spawnSync(join(dir, 'bin', 'run.bun'), ['run', '--skill', 'x'], {
        encoding: 'utf-8',
      });

    // the absent-skill frame with its `  - <skill> (repo=… role=…)` entries cut: the two runtimes
    // walk the skill dirs in different orders, so only the entries differ, never the frame
    const asFrameSansSkillEntries = (stderr: string): string =>
      stderr
        .split('\n')
        .filter((line) => !/^ {2}- .+ \(repo=.+ role=.+\)$/.test(line))
        .join('\n');

    // this repo's real run.jit, so a cell that runs the real bundle through the dispatcher can
    // compare its bytes to jit's; a drift in the dispatcher's own flags then shows as a diff
    const runRealJit = (args: string[]) =>
      spawnSync(resolve(PATH_BIN, 'run.jit'), args, {
        cwd: resolve(PATH_BIN, '..'),
        encoding: 'utf-8',
      });

    when('[t0] bun.exe is the real runtime', () => {
      const result = useBeforeAll(async () =>
        runLayout(
          genLayout({
            slug: 'dispatch-bun-real',
            bundle: true,
            bunExe: 'real',
            variant: false,
          }),
        ),
      );

      then('the bundle runs on it', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout.trim()).toEqual('BUNDLE');
      });
    });

    when('[t1] postinstall blocked: stub bun.exe, @oven variant', () => {
      const result = useBeforeAll(async () =>
        runLayout(
          genLayout({
            slug: 'dispatch-bun-stub-variant',
            bundle: true,
            bunExe: 'stub',
            variant: true,
          }),
        ),
      );

      then('the bundle runs on the variant, not jit', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout.trim()).toEqual('BUNDLE');
      });
    });

    when('[t2] no pinned bun runs: a stub and no variant', () => {
      const result = useBeforeAll(async () =>
        runLayout(
          genLayout({
            slug: 'dispatch-bun-stub-novariant',
            bundle: true,
            bunExe: 'stub',
            variant: false,
          }),
        ),
      );

      then('it falls to jit, and never execs the stub', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout.trim()).toEqual('JIT');
      });
    });

    when('[t3] bun is absent from the install', () => {
      const result = useBeforeAll(async () =>
        runLayout(
          genLayout({
            slug: 'dispatch-bun-absent',
            bundle: true,
            bunExe: 'absent',
            variant: false,
          }),
        ),
      );

      then('it falls to jit', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout.trim()).toEqual('JIT');
      });
    });

    when('[t4] the bundle is absent, and bun is real', () => {
      const result = useBeforeAll(async () =>
        runLayout(
          genLayout({
            slug: 'dispatch-bundle-absent',
            bundle: false,
            bunExe: 'real',
            variant: false,
          }),
        ),
      );

      then('it falls to jit, never a no-such-file crash', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout.trim()).toEqual('JIT');
        expect(result.stderr).not.toContain('No such file');
      });
    });

    when('[t5] the real built bundle, on the real bun, via the dispatcher', () => {
      const result = useBeforeAll(async () => {
        const dir = genLayout({
          slug: 'dispatch-bundle-real',
          bundle: false,
          bunExe: 'real',
          variant: false,
        });
        for (const file of ['run.bun.rhachet-run.js', 'run.bun.rhachet-run.js.jsc'])
          copyFileSync(resolve(PATH_BIN, file), join(dir, 'bin', file));

        // the cwd is this repo, so the bundle finds the say-hello skill
        return spawnSync(
          join(dir, 'bin', 'run.bun'),
          ['run', '--skill', 'say-hello'],
          { cwd: resolve(PATH_BIN, '..'), encoding: 'utf-8' },
        );
      });

      then('the bundle runs the skill, and jit never runs', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('hello');
        expect(result.stdout).not.toContain('JIT');
      });

      const jit = useBeforeAll(async () =>
        runRealJit(['run', '--skill', 'say-hello']),
      );
      then('it prints the same stdout and stderr as jit, through the dispatcher', () => {
        expect(result.stdout).toEqual(jit.stdout);
        expect(result.stderr).toEqual(jit.stderr);
      });
    });

    when('[t6] a pnpm layout: bun is a symlink, its @oven variant beside the target', () => {
      const result = useBeforeAll(async () => {
        const dir = genLayout({
          slug: 'dispatch-bun-pnpm-symlink',
          bundle: true,
          bunExe: 'absent',
          variant: false,
        });

        // pnpm's virtual dir: a stub bun.exe, since postinstall was blocked, and the variants beside it
        const dirVirtual = join(dir, 'node_modules/.pnpm/bun@1.3.5/node_modules');
        mkdirSync(join(dirVirtual, 'bun', 'bin'), { recursive: true });
        writeFileSync(
          join(dirVirtual, 'bun/bin/bun.exe'),
          '#!/usr/bin/env node\nconsole.error("postinstall did not run");\n',
          { mode: 0o755 },
        );
        for (const variant of PLATFORM_VARIANTS) {
          mkdirSync(join(dirVirtual, '@oven', variant, 'bin'), { recursive: true });
          symlinkSync(PATH_BUN_REAL, join(dirVirtual, '@oven', variant, 'bin/bun'));
        }

        // the top-level `bun` is a symlink into the virtual dir, as pnpm lays it out
        mkdirSync(join(dir, 'node_modules'), { recursive: true });
        symlinkSync(join(dirVirtual, 'bun'), join(dir, 'node_modules/bun'));
        return runLayout(dir);
      });

      then('the bundle runs on the variant found through the symlink', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout.trim()).toEqual('BUNDLE');
      });
    });

    when('[t7] the real bundle, shipped with no sourcemap, hits an error', () => {
      const result = useBeforeAll(async () => {
        const dir = genLayout({
          slug: 'dispatch-bundle-real-error',
          bundle: false,
          bunExe: 'real',
          variant: false,
        });
        for (const file of ['run.bun.rhachet-run.js', 'run.bun.rhachet-run.js.jsc'])
          copyFileSync(resolve(PATH_BIN, file), join(dir, 'bin', file));
        return spawnSync(
          join(dir, 'bin', 'run.bun'),
          ['run', '--skill', 'no-such-skill-for-this-test'],
          { cwd: resolve(PATH_BIN, '..'), encoding: 'utf-8' },
        );
      });

      then('it fails as the cli does, a constraint on exit 2, with no word from bun about the absent sourcemap', () => {
        expect(result.status).toEqual(2);
        expect(result.stdout).not.toContain('JIT');
        expect(result.stderr.toLowerCase()).not.toContain('sourcemap');
        expect(result.stderr.toLowerCase()).not.toContain('source map');
      });

      then('its stderr names the absent skill, the line a hook reads', () => {
        expect(result.stderr).toContain('no-such-skill-for-this-test');
      });

      // a compare to jit, not a snapshot: the frame lists linked skills, so it moves as skills are added.
      // both run in a hook's env: no FORCE_COLOR, which jest sets and bun's console.error honors
      const pair = useBeforeAll(async () => {
        const args = ['run', '--skill', 'no-such-skill-for-this-test'];
        const env = { ...process.env, FORCE_COLOR: undefined };
        const dir = genLayout({
          slug: 'dispatch-bundle-real-error-hookenv',
          bundle: false,
          bunExe: 'real',
          variant: false,
        });
        for (const file of ['run.bun.rhachet-run.js', 'run.bun.rhachet-run.js.jsc'])
          copyFileSync(resolve(PATH_BIN, file), join(dir, 'bin', file));
        const options = { cwd: resolve(PATH_BIN, '..'), encoding: 'utf-8' as const, env };
        return {
          bundle: spawnSync(join(dir, 'bin', 'run.bun'), args, options),
          jit: spawnSync(resolve(PATH_BIN, 'run.jit'), args, options),
        };
      });
      then('its stderr frame is the same as jit in a hook env, so no bun line slips in', () => {
        expect(pair.jit.status).toEqual(2);
        expect(pair.bundle.status).toEqual(2);
        expect(asFrameSansSkillEntries(pair.bundle.stderr)).toEqual(
          asFrameSansSkillEntries(pair.jit.stderr),
        );
        expect(pair.bundle.stdout).toEqual(pair.jit.stdout);
      });
    });

    when('[t8] the real bundle runs in a cwd whose bunfig.toml declares a preload', () => {
      const result = useBeforeAll(async () => {
        const dir = genLayout({
          slug: 'dispatch-bundle-real-bunfig',
          bundle: false,
          bunExe: 'real',
          variant: false,
        });
        for (const file of ['run.bun.rhachet-run.js', 'run.bun.rhachet-run.js.jsc'])
          copyFileSync(resolve(PATH_BIN, file), join(dir, 'bin', file));

        // a consumer's cwd: a bunfig.toml with a preload that would print if bun read it,
        //   a .env that would leak a var if bun loaded it, and a skill that echoes that var
        const cwd = join(dir, 'consumer');
        const dirSkills = join(cwd, '.agent/repo=.this/role=any/skills');
        mkdirSync(dirSkills, { recursive: true });
        spawnSync('git', ['init', '-q'], { cwd });
        writeFileSync(join(cwd, 'bunfig.toml'), 'preload = ["./preload.js"]\n');
        writeFileSync(join(cwd, 'preload.js'), "console.log('PRELOADED');\n");
        writeFileSync(join(cwd, '.env'), 'RHACHET_PROBE_ENV=LEAKED\n');
        writeFileSync(join(cwd, '.env.local'), 'RHACHET_PROBE_ENV_LOCAL=LEAKED\n');
        writeFileSync(join(cwd, '.env.production'), 'RHACHET_PROBE_ENV_MODE=LEAKED\n');
        writeFileSync(
          join(dirSkills, 'probe-env.sh'),
          [
            '#!/usr/bin/env bash',
            'echo "probe=${RHACHET_PROBE_ENV:-unset}"',
            'echo "probe.local=${RHACHET_PROBE_ENV_LOCAL:-unset}"',
            'echo "probe.mode=${RHACHET_PROBE_ENV_MODE:-unset}"',
            '',
          ].join('\n'),
          { mode: 0o755 },
        );

        // a human's global bunfig, with a preload of its own
        const home = join(dir, 'home');
        mkdirSync(home, { recursive: true });
        writeFileSync(join(home, '.bunfig.toml'), `preload = ["${join(home, 'preload.js')}"]\n`);
        writeFileSync(join(home, 'preload.js'), "console.log('GLOBAL_PRELOADED');\n");
        return spawnSync(
          join(dir, 'bin', 'run.bun'),
          ['run', '--skill', 'probe-env'],
          {
            cwd,
            encoding: 'utf-8',
            env: { ...process.env, HOME: home, XDG_CONFIG_HOME: home, NODE_ENV: 'production' },
          },
        );
      });

      then('the bundle runs the consumer skill', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('probe=');
        expect(result.stdout).not.toContain('JIT');
      });

      then('the consumer preload never runs inside rhachet', () => {
        expect(result.stdout).not.toContain('PRELOADED');
        expect(result.stderr).not.toContain('PRELOADED');
      });

      then('the consumer .env never reaches the skill env, as under jit', () => {
        expect(result.stdout).toContain('probe=unset');
      });

      then('nor does .env.local, nor .env.$NODE_ENV', () => {
        expect(result.stdout).toContain('probe.local=unset');
        expect(result.stdout).toContain('probe.mode=unset');
      });

      then('a global ~/.bunfig.toml preload never runs inside rhachet', () => {
        expect(result.stdout).not.toContain('GLOBAL_PRELOADED');
        expect(result.stderr).not.toContain('GLOBAL_PRELOADED');
      });
    });

    when('[t9] a decoy bun is first on PATH, and no pinned bun runs', () => {
      const result = useBeforeAll(async () => {
        const dir = genLayout({
          slug: 'dispatch-bun-decoy-path',
          bundle: true,
          bunExe: 'absent',
          variant: false,
        });
        const dirDecoy = join(dir, 'decoy');
        mkdirSync(dirDecoy, { recursive: true });
        writeFileSync(join(dirDecoy, 'bun'), '#!/bin/sh\necho DECOY\n', { mode: 0o755 });
        return spawnSync(join(dir, 'bin', 'run.bun'), ['run', '--skill', 'x'], {
          encoding: 'utf-8',
          env: { ...process.env, PATH: `${dirDecoy}:${process.env.PATH}` },
        });
      });

      then('it falls to jit, and the PATH bun never runs', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout.trim()).toEqual('JIT');
        expect(result.stdout).not.toContain('DECOY');
      });
    });

    when('[t10] the real built roles bundle, on the real bun, via the dispatcher', () => {
      // a hook boots through `roles boot`, so the roles route needs its own walk through run.bun
      const result = useBeforeAll(async () => {
        const dir = genLayout({
          slug: 'dispatch-roles-bundle-real',
          bundle: false,
          bunExe: 'real',
          variant: false,
        });
        for (const file of [
          'run.bun.rhachet-roles.js',
          'run.bun.rhachet-roles.js.jsc',
        ])
          copyFileSync(resolve(PATH_BIN, file), join(dir, 'bin', file));

        // an install carries js-tiktoken, a declared dependency the bundle keeps external; a boot
        // that counts tokens on a memo miss reaches it. the absent case is tokenizer.absent's
        symlinkSync(
          realpathSync(join(PATH_BIN, '..', 'node_modules', 'js-tiktoken')),
          join(dir, 'node_modules', 'js-tiktoken'),
        );

        // the cwd is this repo, so the bundle finds the .this/any role
        return spawnSync(
          join(dir, 'bin', 'run.bun'),
          ['roles', 'boot', '--repo', '.this', '--role', 'any'],
          { cwd: resolve(PATH_BIN, '..'), encoding: 'utf-8' },
        );
      });

      then('the bundle boots the role, and jit never runs', () => {
        // status and stderr asserted together, so a red run names its cause in the log
        expect({ status: result.status, stderr: result.stderr }).toEqual({
          status: 0,
          stderr: '',
        });
        expect(result.stdout).toContain('define.rhachet.v3');
        expect(result.stdout).not.toContain('JIT');
      });

      const jit = useBeforeAll(async () =>
        runRealJit(['roles', 'boot', '--repo', '.this', '--role', 'any']),
      );
      then('it prints the same stdout and stderr as jit, through the dispatcher', () => {
        expect(result.stdout).toEqual(jit.stdout);
        expect(result.stderr).toEqual(jit.stderr);
      });
    });

    // a consumer's install: rhachet at `<project>/node_modules/rhachet`, bun hoisted beside it,
    // so the dispatcher must reach bun through `$SCRIPT_DIR/../../bun`, not its own node_modules
    const genConsumerLayout = (input: {
      slug: string;
      bunExe: 'real' | 'stub';
      oven: 'none' | 'beside' | 'nested';
    }): string => {
      const project = genTempDir({ slug: input.slug });
      const dirRhachet = join(project, 'node_modules', 'rhachet');
      mkdirSync(join(dirRhachet, 'bin'), { recursive: true });
      copyFileSync(resolve(PATH_BIN, 'run.bun'), join(dirRhachet, 'bin', 'run.bun'));
      chmodSync(join(dirRhachet, 'bin', 'run.bun'), 0o755);
      writeFileSync(join(dirRhachet, 'bin', 'run.jit'), '#!/bin/sh\necho JIT\n', {
        mode: 0o755,
      });
      writeFileSync(
        join(dirRhachet, 'bin', 'run.bun.rhachet-run.js'),
        "console.log('BUNDLE');\n",
      );

      // bun, hoisted to the project's node_modules
      const dirBun = join(project, 'node_modules', 'bun');
      mkdirSync(join(dirBun, 'bin'), { recursive: true });
      if (input.bunExe === 'real')
        symlinkSync(PATH_BUN_REAL, join(dirBun, 'bin', 'bun.exe'));
      if (input.bunExe === 'stub')
        writeFileSync(
          join(dirBun, 'bin', 'bun.exe'),
          '#!/usr/bin/env node\nconsole.error("postinstall did not run");\n',
          { mode: 0o755 },
        );

      // the @oven variants: npm hoists them beside bun; a nested install keeps them under bun
      const dirOven =
        input.oven === 'beside'
          ? join(project, 'node_modules', '@oven')
          : join(dirBun, 'node_modules', '@oven');
      if (input.oven !== 'none')
        for (const variant of PLATFORM_VARIANTS) {
          mkdirSync(join(dirOven, variant, 'bin'), { recursive: true });
          symlinkSync(PATH_BUN_REAL, join(dirOven, variant, 'bin', 'bun'));
        }
      return dirRhachet;
    };

    when('[t11] a consumer install: bun hoisted beside rhachet, postinstall ran', () => {
      const result = useBeforeAll(async () =>
        runLayout(
          genConsumerLayout({
            slug: 'dispatch-consumer-hoisted',
            bunExe: 'real',
            oven: 'none',
          }),
        ),
      );

      then('the bundle runs on the hoisted bun, not jit', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout.trim()).toEqual('BUNDLE');
      });
    });

    when('[t12] a consumer install: postinstall blocked, @oven hoisted beside bun', () => {
      const result = useBeforeAll(async () =>
        runLayout(
          genConsumerLayout({
            slug: 'dispatch-consumer-oven-beside',
            bunExe: 'stub',
            oven: 'beside',
          }),
        ),
      );

      then('the bundle runs on the hoisted variant, not jit', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout.trim()).toEqual('BUNDLE');
      });
    });

    when('[t13] a consumer install: postinstall blocked, @oven nested under bun', () => {
      const result = useBeforeAll(async () =>
        runLayout(
          genConsumerLayout({
            slug: 'dispatch-consumer-oven-nested',
            bunExe: 'stub',
            oven: 'nested',
          }),
        ),
      );

      then('the bundle runs on the nested variant, not jit', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout.trim()).toEqual('BUNDLE');
      });
    });
  });
});
