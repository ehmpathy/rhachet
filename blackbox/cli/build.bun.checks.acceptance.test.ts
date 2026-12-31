import { ConstraintError } from 'helpful-errors';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const PATH_REPO = resolve(__dirname, '../..');

/**
 * .what = runs one of the real `package.json` scripts in a temp layout, and returns what it printed
 * .why = the two build checks print the refusals a maintainer reads, so the render is the contract;
 *        the script string is read from `package.json`, so the test cannot drift from the script
 */
const runBuildCheck = (input: {
  script: 'build:compile:bun:check:before' | 'build:compile:bun:check:after';
  pin: string;
  bundles: Array<'run' | 'roles'>;
}): { status: number | null; stdout: string; stderr: string } => {
  const scripts = JSON.parse(
    readFileSync(join(PATH_REPO, 'package.json'), 'utf-8'),
  ).scripts as Record<string, string>;
  const command = scripts[input.script];
  if (!command)
    throw new ConstraintError('the build check is absent from package.json', {
      hint: `declare scripts["${input.script}"] in package.json`,
    });
  const cwd = genTempDir({ slug: `build-bun-checks-${input.script}` });
  writeFileSync(
    join(cwd, 'package.json'),
    JSON.stringify({ optionalDependencies: { bun: input.pin } }),
  );
  mkdirSync(join(cwd, 'bin'), { recursive: true });
  for (const bundle of input.bundles)
    writeFileSync(join(cwd, `bin/run.bun.rhachet-${bundle}.js.jsc`), '');

  // the repo's own bin dir supplies `bun`, as it does under `npm run`
  const result = spawnSync('sh', ['-c', command], {
    cwd,
    encoding: 'utf-8',
    env: {
      ...process.env,
      PATH: `${join(PATH_REPO, 'node_modules/.bin')}:${process.env.PATH}`,
    },
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
};

/**
 * .what = the version of the bun the checks will see
 * .why = the render names it, and a snapshot must not move when the build bun is bumped
 */
const getBunVersion = (): string => {
  const result = spawnSync('bun', ['--version'], {
    encoding: 'utf-8',
    env: {
      ...process.env,
      PATH: `${join(PATH_REPO, 'node_modules/.bin')}:${process.env.PATH}`,
    },
  });
  if (result.status !== 0)
    throw new ConstraintError('bun is required to run the build checks', {
      hint: 'install the repo deps: pnpm install',
    });
  return result.stdout.trim();
};

describe('build:compile:bun checks', () => {
  const bunVersion = getBunVersion();

  // both streams, so a render that moves between stdout and stderr shows in the snapshot
  const asMasked = (result: { stdout: string; stderr: string }) => ({
    stdout: result.stdout.split(bunVersion).join('<build-bun-version>'),
    stderr: result.stderr.split(bunVersion).join('<build-bun-version>'),
  });

  given('[case1] check:before', () => {
    when('[t0] the build bun is off the pin', () => {
      const result = useBeforeAll(async () =>
        runBuildCheck({
          script: 'build:compile:bun:check:before',
          pin: '0.0.1',
          bundles: [],
        }),
      );

      then('it exits 2, a constraint the maintainer fixes, and names both versions and the fix on stderr', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain(
          '✋ ConstraintError: build bun differs from the pinned runtime',
        );
        expect(result.stderr).toContain(
          'pinned    = 0.0.1, from package.json optionalDependencies.bun',
        );
        expect(result.stderr).toContain(
          `      ├─ pin \`bun\` to ${bunVersion} in optionalDependencies`,
        );
        expect(result.stderr).toContain('      └─ or build with bun 0.0.1');
        expect(result.stdout).not.toContain('ConstraintError');
      });

      then('the render matches the snapshot', () => {
        expect(asMasked(result)).toMatchSnapshot();
      });
    });

    when('[t1] the build bun equals the pin', () => {
      const result = useBeforeAll(async () =>
        runBuildCheck({
          script: 'build:compile:bun:check:before',
          pin: bunVersion,
          bundles: [],
        }),
      );

      then('it exits 0, names the bun it found, and writes no stderr', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain(`👌 bun installed: ${bunVersion}`);
        expect(result.stderr).toEqual('');
      });

      then('the render matches the snapshot', () => {
        expect(asMasked(result)).toMatchSnapshot();
      });
    });
  });

  given('[case2] check:after, with every bundle present', () => {
    when('[t0] the check runs', () => {
      const result = useBeforeAll(async () =>
        runBuildCheck({
          script: 'build:compile:bun:check:after',
          pin: '0.0.1',
          bundles: ['run', 'roles'],
        }),
      );

      then('it exits 0, names both bundles, and writes no stderr', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('🔍 bytecode check...');
        expect(result.stdout).toContain('👌 bytecode bundles created');
        expect(result.stderr).toEqual('');
      });

      then('the render matches the snapshot', () => {
        expect(asMasked(result)).toMatchSnapshot();
      });
    });
  });

  given('[case3] check:after, with a bundle absent', () => {
    when('[t0] only the run bundle is absent', () => {
      const result = useBeforeAll(async () =>
        runBuildCheck({
          script: 'build:compile:bun:check:after',
          pin: '0.0.1',
          bundles: ['roles'],
        }),
      );

      then('it exits 1, a malfunction of the build, and names only run on stderr, as the last branch', () => {
        expect(result.status).toEqual(1);
        expect(result.stderr).toContain(
          '💥 MalfunctionError: bytecode bundles not found',
        );
        expect(result.stderr).toContain(
          '   │  └─ bin/run.bun.rhachet-run.js.jsc',
        );
        expect(result.stderr).not.toContain('rhachet-roles.js.jsc');
        expect(result.stdout).not.toContain('MalfunctionError');
      });

      then('it names the fix', () => {
        expect(result.stderr).toContain(
          '      ├─ check that build:compile:bun:run and build:compile:bun:roles pass --bytecode',
        );
        expect(result.stderr).toContain(
          '      └─ then rerun pnpm run build:compile:bun',
        );
      });

      then('the render matches the snapshot', () => {
        expect(asMasked(result)).toMatchSnapshot();
      });
    });

    when('[t1] both bundles are absent', () => {
      const result = useBeforeAll(async () =>
        runBuildCheck({
          script: 'build:compile:bun:check:after',
          pin: '0.0.1',
          bundles: [],
        }),
      );

      then('it exits 1, the first path on a peer branch', () => {
        expect(result.status).toEqual(1);
        expect(result.stderr).toContain(
          '   │  ├─ bin/run.bun.rhachet-run.js.jsc',
        );
        expect(result.stderr).toContain(
          '   │  └─ bin/run.bun.rhachet-roles.js.jsc',
        );
      });

      then('the render matches the snapshot', () => {
        expect(asMasked(result)).toMatchSnapshot();
      });
    });

    when('[t2] only the roles bundle is absent', () => {
      const result = useBeforeAll(async () =>
        runBuildCheck({
          script: 'build:compile:bun:check:after',
          pin: '0.0.1',
          bundles: ['run'],
        }),
      );

      then('it exits 1 and names only roles, as the last branch', () => {
        expect(result.status).toEqual(1);
        expect(result.stderr).toContain(
          '   │  └─ bin/run.bun.rhachet-roles.js.jsc',
        );
        expect(result.stderr).not.toContain('rhachet-run.js.jsc');
      });

      then('the render matches the snapshot', () => {
        expect(asMasked(result)).toMatchSnapshot();
      });
    });
  });
});
