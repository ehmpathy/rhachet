import { spawnSync } from 'child_process';
import { writeFileSync } from 'fs';
import { basename, join } from 'path';
import { ConstraintError } from 'helpful-errors';
import { genTempDir, given, then, useThen, when } from 'test-fns';

/**
 * .what = the help and refusal surfaces of `test.acceptance.credfree`, snapped
 * .why = the skill renders `--help` from its own header comment, so the header IS the emitted
 *   contract (rule.always.resnap-the-help-a-skill-renders). a snapshot here makes an edit to
 *   that header show as a diff in the same change
 *
 * .note = an integration test: it spawns bash. one case (case5) runs jest, scoped to the one
 *   bash-only probe suite, so the `--what integration` path is proven, not only its refusal.
 *   it runs no build: the skill sees this suite's JEST_WORKER_ID, so the shard's dist/ is
 *   never rewritten under its readers (#980)
 */

/** this file sits at `.agent/repo=.this/role=any/skills/`, so four hops reach the repo root */
const REPO_ROOT = join(__dirname, '..', '..', '..', '..');

/**
 * .what = run the skill with args, from the repo root
 */
const runSkill = (input: {
  args: string[];
  env?: NodeJS.ProcessEnv;
}): { status: number | null; stdout: string; stderr: string } => {
  const result = spawnSync(
    'bash',
    [join(__dirname, 'test.acceptance.credfree.sh'), ...input.args],
    { cwd: REPO_ROOT, encoding: 'utf-8', env: input.env ?? process.env },
  );
  // the log file is named by its run time, and the counts of a nested suite grow as it does,
  //   so both are masked; the rest of the frame is data
  const mask = (text: string): string =>
    text
      .split(REPO_ROOT)
      .join('<repo>')
      .replace(/(Tests:|Snapshots:)(\s+)[^\n]*/g, '$1$2<counts>')
      .replace(/\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z\.log/g, '<time>.log');
  return {
    status: result.status,
    stdout: mask(result.stdout),
    stderr: mask(result.stderr),
  };
};

describe('test.acceptance.credfree', () => {
  given('[case1] the help flag', () => {
    when('[t0] `--help`', () => {
      const run = useThen('exits 0', () => runSkill({ args: ['--help'] }));

      then('it renders the header contract, with the scope caution', () => {
        expect(run.status).toEqual(0);
        expect(run.stdout).toContain('--scope');
        expect(run.stdout).toContain('🟡 it matches the ABSOLUTE path');
      });
      then('the help holds its shape', () => {
        expect(run.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case2] no --scope', () => {
    when('[t0] the skill runs with no args', () => {
      const run = useThen('exits 2', () => runSkill({ args: [] }));

      then('it refuses, before any build or jest run', () => {
        expect(run.status).toEqual(2);
      });
      then('the refusal holds its shape', () => {
        expect(run.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case3] a --scope that matches the repo root path', () => {
    when('[t0] the scope is the repo dir name itself', () => {
      // the repo dir name matches the root on any host, as a branch slug in a worktree name does
      const run = useThen('exits 2', () =>
        runSkill({ args: ['--scope', basename(REPO_ROOT)] }),
      );

      then('it refuses before any build or jest run', () => {
        expect(run.status).toEqual(2);
        expect(run.stderr).toContain(
          '--scope matches the repo root, so it would run every suite',
        );
      });
    });

    when('[t1] the scope is a bare dot', () => {
      const run = useThen('exits 2', () => runSkill({ args: ['--scope', '.'] }));

      then('it refuses, and names the anchor fix', () => {
        expect(run.status).toEqual(2);
        expect(run.stderr).toContain('anchor it on the file name');
      });
    });
  });

  given('[case4] a --what that names no tier', () => {
    when('[t0] the skill runs with --what unit', () => {
      const run = useThen('exits 2', () =>
        runSkill({ args: ['--what', 'unit', '--scope', 'asRoleBootBody'] }),
      );

      then('it refuses before any build or jest run, and names the tiers', () => {
        expect(run.status).toEqual(2);
        expect(run.stderr).toContain(
          '--what must be acceptance or integration',
        );
        expect(run.stderr).toContain('what = unit');
      });
      then('the refusal holds its shape', () => {
        expect(run.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case5] --what integration, scoped to one fast integration suite', () => {
    when('[t0] the skill runs it', () => {
      const run = useThen('exits 0', () =>
        runSkill({
          args: [
            '--what',
            'integration',
            '--scope',
            'bun\\.compiled\\.lookup\\.probe\\.integration',
          ],
        }),
      );

      then('jest runs that integration suite, and it passes', () => {
        // the whole run in one object, so a failure shows what the nested jest printed
        expect(run).toMatchObject({
          status: 0,
          stdout: expect.stringContaining('Test Suites: 1 passed, 1 total'),
        });
      });
      then('it runs no build, since this suite reads the dist/ it has (#980)', () => {
        // a build here rewrote dist/ under every other suite of the shard, and each cli those
        //   suites spawned in that window died on `Cannot find module '@src/…'`
        expect(run.stdout).toContain(
          'skipped, since a test suite runs this skill and reads the dist/ it has',
        );
      });
      then('the summary frame reads the same as its snapshot', () => {
        expect(run.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case6] no test suite runs the skill, and a pnpm stub answers', () => {
    // the env of a plain terminal: jest's own worker id is dropped, so the skill builds
    const envOfTerminal = (stubDir: string): NodeJS.ProcessEnv => {
      const { JEST_WORKER_ID: _dropped, ...rest } = process.env;
      return { ...rest, PATH: `${stubDir}:${process.env.PATH}` };
    };
    // the stub answers only the build call; every other call goes to the real pnpm, so the
    //   skill's own `pnpm exec jest` is a real run and a wrong argv fails as it would in life
    const genStub = (input: { onBuild: string }): string => {
      const found = spawnSync('bash', ['-c', 'command -v pnpm']);
      const pnpmReal = found.stdout ? String(found.stdout).trim() : '';
      if (found.error || found.status !== 0 || !pnpmReal)
        throw new ConstraintError('pnpm is required', {
          hint: 'corepack enable pnpm',
          probeStatus: found.status,
          probeError: found.error?.message ?? null,
        });
      const dir = genTempDir({ slug: 'credfree-pnpm-stub' });
      writeFileSync(
        join(dir, 'pnpm'),
        [
          '#!/usr/bin/env bash',
          `if [ "$1" = "run" ] && [ "$2" = "build:ifstale" ]; then ${input.onBuild}; fi`,
          `exec "${pnpmReal}" "$@"`,
          '',
        ].join('\n'),
        { mode: 0o755 },
      );
      return dir;
    };

    when('[t0] the build step passes', () => {
      const run = useThen('exits 0', () =>
        runSkill({
          args: [
            '--what',
            'integration',
            '--scope',
            'bun\\.compiled\\.lookup\\.probe\\.integration',
          ],
          env: envOfTerminal(genStub({ onBuild: 'exit 0' })),
        }),
      );

      then('it ran the build, and says so', () => {
        expect(run.status).toEqual(0);
        expect(run.stdout).toContain('ran when stale');
      });
      then('jest then ran the scoped suite for real, and it passed', () => {
        expect(run.stdout).toContain('Test Suites: 1 passed, 1 total');
      });
      then('the summary frame reads the same as its snapshot', () => {
        expect(run.stdout).toMatchSnapshot();
      });
    });

    when('[t1] the build step fails', () => {
      const run = useThen('exits 2', () =>
        runSkill({
          args: [
            '--what',
            'integration',
            '--scope',
            'bun\\.compiled\\.lookup\\.probe\\.integration',
          ],
          env: envOfTerminal(
            genStub({ onBuild: 'echo build exploded; exit 1' }),
          ),
        }),
      );

      then('it is a constraint the caller repairs, and no suite ran', () => {
        expect(run.status).toEqual(2);
        expect(run.stderr).toContain(
          'ConstraintError: build:ifstale failed, so no suite ran',
        );
      });
      then('the refusal reads the same as its snapshot', () => {
        expect(run.stderr).toMatchSnapshot();
      });
    });
  });
});
