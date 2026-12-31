import { ConstraintError } from 'helpful-errors';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const PATH_REPO = resolve(__dirname, '../..');

/**
 * .what = runs one cli call two ways: the built bytecode bundle on the pinned bun, and run.jit
 * .why = run.jit prints the same stdout as the bundle, so a call through bin/run passes on jit
 *        alone; only a direct exec of the real bundle proves the fast path runs, and a compare
 *        to jit proves it prints the same bytes
 */
const runBothWays = (input: {
  bundle: 'run.bun.rhachet-run.js' | 'run.bun.rhachet-roles.js';
  args: string[];
  cwd?: { bundle: string; jit: string };
  stdin?: string;
}): {
  bundle: { status: number | null; stdout: string; stderr: string };
  jit: { status: number | null; stdout: string; stderr: string };
} => {
  // the bundle must be built; an absent one would only prove the fallback
  const pathBundle = join(PATH_REPO, 'bin', input.bundle);
  if (!existsSync(`${pathBundle}.jsc`))
    throw new ConstraintError('the bytecode bundle is not built', {
      hint: 'build it: npm run build:compile',
      pathBundle,
    });

  // the repo's own bin dir supplies the pinned bun
  const env = {
    ...process.env,
    PATH: `${join(PATH_REPO, 'node_modules/.bin')}:${process.env.PATH}`,
  };
  // the same flags bin/run.bun passes, so this execs the bundle exactly as the dispatcher does
  const flagsBun = ['--no-install', '--config=/dev/null', '--env-file=/dev/null'];
  const viaBundle = spawnSync('bun', [...flagsBun, pathBundle, ...input.args], {
    cwd: input.cwd?.bundle ?? PATH_REPO,
    encoding: 'utf-8',
    env,
    input: input.stdin,
  });
  const viaJit = spawnSync(join(PATH_REPO, 'bin/run.jit'), input.args, {
    cwd: input.cwd?.jit ?? PATH_REPO,
    encoding: 'utf-8',
    env,
    input: input.stdin,
  });
  return {
    bundle: {
      status: viaBundle.status,
      stdout: viaBundle.stdout,
      stderr: viaBundle.stderr,
    },
    jit: { status: viaJit.status, stdout: viaJit.stdout, stderr: viaJit.stderr },
  };
};

/**
 * .what = a temp repo whose `.this/any` role has one brief, and no token memo
 * .why = a cold memo makes `roles cost` load js-tiktoken, which the bundle marks external
 */
const genRepoWithOneBrief = (input: { slug: string }): string => {
  const cwd = genTempDir({ slug: input.slug });

  // its own git root, so the role lookup stops here rather than at this repo
  spawnSync('git', ['init', '-q'], { cwd });
  const dirBriefs = join(cwd, '.agent/repo=.this/role=any/briefs');
  mkdirSync(dirBriefs, { recursive: true });
  writeFileSync(
    join(dirBriefs, 'surf.md'),
    '# surf\n\npaddle out past the break, then wait for a set.\n',
  );
  return cwd;
};

/**
 * .what = a temp repo whose `.this/any` role has one skill that echoes its stdin
 * .why = a piped skill (`printf … | rhx git.commit.set -m @stdin`) is the daily shape, so the
 *        bundle must pass stdin through to the skill as jit does
 */
const genRepoWithStdinSkill = (input: { slug: string }): string => {
  const cwd = genTempDir({ slug: input.slug });

  // its own git root, so the skill lookup stops here rather than at this repo
  spawnSync('git', ['init', '-q'], { cwd });
  const dirSkills = join(cwd, '.agent/repo=.this/role=any/skills');
  mkdirSync(dirSkills, { recursive: true });
  writeFileSync(
    join(dirSkills, 'echo-stdin.sh'),
    '#!/usr/bin/env bash\nprintf "got=%s\\n" "$(cat)"\n',
    { mode: 0o755 },
  );
  return cwd;
};

/**
 * .what = masks the temp dir names, which differ per run
 * .why = the two runs use two temp repos; only the counts must match
 */
const asMaskedTempDirs = (stdout: string): string =>
  stdout.split(/bundle-parity-cost-(?:bundle|jit)/).join('bundle-parity-cost');

describe('bytecode bundle parity with jit', () => {
  given('[case1] the roles bundle', () => {
    when('[t0] roles boot runs both ways', () => {
      const result = useBeforeAll(async () =>
        runBothWays({
          bundle: 'run.bun.rhachet-roles.js',
          args: ['roles', 'boot', '--repo', '.this', '--role', 'any'],
        }),
      );

      then('the bundle exits 0 and boots the role', () => {
        expect(result.bundle.status).toEqual(0);
        expect(result.bundle.stdout).toContain('define.rhachet.v3');
      });

      then('the bundle prints the same bytes as jit', () => {
        expect(result.jit.status).toEqual(0);
        expect(result.bundle.stdout).toEqual(result.jit.stdout);
      });

      then('the bundle prints the same stderr as jit, since a hook reads it', () => {
        expect(result.bundle.stderr).toEqual(result.jit.stderr);
      });
    });
  });

  given('[case2] the run bundle', () => {
    when('[t0] run --skill say-hello runs both ways', () => {
      const result = useBeforeAll(async () =>
        runBothWays({
          bundle: 'run.bun.rhachet-run.js',
          args: ['run', '--skill', 'say-hello'],
        }),
      );

      then('the bundle exits 0 and runs the skill', () => {
        expect(result.bundle.status).toEqual(0);
        expect(result.bundle.stdout).toContain('hello');
      });

      then('the bundle prints the same bytes as jit', () => {
        expect(result.jit.status).toEqual(0);
        expect(result.bundle.stdout).toEqual(result.jit.stdout);
      });

      then('the bundle prints the same stderr as jit, since a hook reads it', () => {
        expect(result.bundle.stderr).toEqual(result.jit.stderr);
      });
    });
  });

  given('[case3] the roles bundle, with a cold token memo', () => {
    when('[t0] roles cost runs both ways over a fresh brief', () => {
      const result = useBeforeAll(async () => {
        // a fresh repo per path, so neither run finds a memo and both must load the encoder
        const cwd = {
          bundle: genRepoWithOneBrief({ slug: 'bundle-parity-cost-bundle' }),
          jit: genRepoWithOneBrief({ slug: 'bundle-parity-cost-jit' }),
        };
        return runBothWays({
          bundle: 'run.bun.rhachet-roles.js',
          args: ['roles', 'cost', '--repo', '.this', '--role', 'any'],
          cwd,
        });
      });

      then('the bundle exits 0, so the external js-tiktoken loads from bin/', () => {
        expect(result.bundle.status).toEqual(0);
        expect(result.bundle.stdout).toContain('surf.md');
      });

      then('the bundle counts the same tokens as jit', () => {
        expect(result.jit.status).toEqual(0);
        expect(asMaskedTempDirs(result.bundle.stdout)).toEqual(
          asMaskedTempDirs(result.jit.stdout),
        );
      });

      then('the bundle prints the same stderr as jit', () => {
        expect(asMaskedTempDirs(result.bundle.stderr)).toEqual(
          asMaskedTempDirs(result.jit.stderr),
        );
      });
    });
  });

  given('[case4] the run bundle, with a piped stdin', () => {
    when('[t0] a skill that reads stdin runs both ways', () => {
      const result = useBeforeAll(async () => {
        const cwdShared = genRepoWithStdinSkill({ slug: 'bundle-parity-stdin' });
        return runBothWays({
          bundle: 'run.bun.rhachet-run.js',
          args: ['run', '--skill', 'echo-stdin'],
          cwd: { bundle: cwdShared, jit: cwdShared },
          stdin: 'fix(surf): wax the board\n\n- detail',
        });
      });

      then('the bundle exits 0 and the skill reads the piped text', () => {
        expect(result.bundle.status).toEqual(0);
        expect(result.bundle.stdout).toContain(
          'got=fix(surf): wax the board\n\n- detail',
        );
      });

      then('the bundle prints the same bytes as jit', () => {
        expect(result.jit.status).toEqual(0);
        expect(result.bundle.stdout).toEqual(result.jit.stdout);
      });

      then('the bundle prints the same stderr as jit', () => {
        expect(result.bundle.stderr).toEqual(result.jit.stderr);
      });
    });
  });
});
