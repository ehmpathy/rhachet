import { ConstraintError } from 'helpful-errors';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const PATH_REPO = resolve(__dirname, '../..');

/**
 * .what = runs the built tokenizer loader under the pinned bun, where `js-tiktoken` is absent
 * .why = the bundle loads `js-tiktoken` at runtime; only bun's own not-found error proves the
 *        wrapper reads the shape bun throws, which a hand-built error in a unit test cannot
 */
const runLoaderUnderBun = (): { status: number | null; stdout: string } => {
  // bun finds the real js-tiktoken from a temp dir, so the probe asks for a module name that
  // no install has, and that still names js-tiktoken: bun then throws its own not-found
  // shape for it. the require is anchored at the fs root and `--no-install` stops a fetch
  const cwd = genTempDir({ slug: 'tokenizer-absent' });
  const pathLoader = join(
    PATH_REPO,
    'dist/domain.operations/brainCost/loadBrainTokenCounter.js',
  );
  writeFileSync(
    join(cwd, 'probe.js'),
    [
      `const { loadBrainTokenCounter } = require(${JSON.stringify(pathLoader)});`,
      "const requireFromRoot = require('node:module').createRequire('/rhachet-probe.js');",
      'try {',
      "  loadBrainTokenCounter({ via: () => requireFromRoot('js-tiktoken-absent-from-every-install') });",
      "  console.log(JSON.stringify({ outcome: 'loaded' }));",
      '} catch (error) {',
      '  console.log(JSON.stringify({ name: error.constructor.name, message: error.message, text: JSON.stringify(error) }));',
      '}',
    ].join('\n'),
  );

  // the repo's own bin dir supplies the pinned bun
  const result = spawnSync('bun', ['--no-install', 'probe.js'], {
    cwd,
    encoding: 'utf-8',
    env: {
      ...process.env,
      NODE_PATH: '',
      PATH: `${join(PATH_REPO, 'node_modules/.bin')}:${process.env.PATH}`,
    },
  });
  if (result.error)
    throw new ConstraintError('bun is required to run the loader probe', {
      hint: 'install the repo deps: pnpm install',
      cause: result.error,
    });
  return { status: result.status, stdout: result.stdout };
};

/**
 * .what = runs the real `roles cost` on a copy of the built roles bundle, where no `js-tiktoken` resolves
 * .why = a human or hook meets a broken install through the cli, so the frame they read is what
 *        the bundle prints, exit code and stderr included. genTempDir keeps its files under
 *        /tmp/test-fns, apart from any node_modules, so the copied bundle's external
 *        `js-tiktoken` require finds no module, as in an install that lost it
 */
const runCostOnCopiedBundle = (input: {
  memo: 'cold' | 'warm';
}): {
  status: number | null;
  stdout: string;
  stderr: string;
  pathRepo: string;
  pathBin: string;
} => {
  // the bundle must be built; an absent one would only prove the probe above
  const pathBundleSource = join(PATH_REPO, 'bin/run.bun.rhachet-roles.js');
  if (!existsSync(`${pathBundleSource}.jsc`))
    throw new ConstraintError('the bytecode bundle is not built', {
      hint: 'build it: npm run build:compile',
      pathBundle: pathBundleSource,
    });

  // a copy, never a symlink: bun resolves a symlinked bundle's imports from its real path, this repo
  const pathBin = genTempDir({ slug: 'tokenizer-absent-bin', clone: 'bin' });

  // a repo with one brief and no token memo, so `roles cost` must load the tokenizer
  const pathRepo = genTempDir({ slug: 'tokenizer-absent-repo', git: true });
  const dirBriefs = join(pathRepo, '.agent/repo=.this/role=any/briefs');
  mkdirSync(dirBriefs, { recursive: true });
  writeFileSync(
    join(dirBriefs, 'surf.md'),
    '# surf\n\npaddle out past the break, then wait for a set.\n',
  );

  // the same flags bin/run.bun passes; the repo's own bin dir supplies the pinned bun
  const runCost = (pathBundle: string) =>
    spawnSync(
      'bun',
      [
        '--no-install',
        '--config=/dev/null',
        '--env-file=/dev/null',
        pathBundle,
        'roles',
        'cost',
        '--repo',
        '.this',
        '--role',
        'any',
      ],
      {
        cwd: pathRepo,
        encoding: 'utf-8',
        env: {
          ...process.env,
          NODE_PATH: '',
          PATH: `${join(PATH_REPO, 'node_modules/.bin')}:${process.env.PATH}`,
        },
      },
    );

  // a warm memo: this repo's own bundle, which finds js-tiktoken, counts the brief first
  if (input.memo === 'warm') {
    const warmup = runCost(pathBundleSource);
    if (warmup.status !== 0)
      throw new ConstraintError('the memo warmup run failed', {
        hint: 'check that this repo installs js-tiktoken: pnpm install',
        stderr: warmup.stderr,
      });
  }

  const result = runCost(join(pathBin, 'run.bun.rhachet-roles.js'));
  if (result.error)
    throw new ConstraintError('bun is required to run the copied bundle', {
      hint: 'install the repo deps: pnpm install',
      cause: result.error,
    });
  return {
    status: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
    pathRepo,
    pathBin,
  };
};

/**
 * .what = the stderr frame with its color codes cut and both names of each temp dir masked
 * .why = a temp dir differs per run and is reached by two names, the symlink genTempDir returns
 *        and the /tmp path bun prints; color codes depend on the env the suite runs in
 */
const asMaskedFrame = (input: {
  result: { stderr: string; pathBin: string; pathRepo: string };
}): string => {
  const masks: Array<[string, string]> = [
    [realpathSync(input.result.pathBin), '<bin>'],
    [input.result.pathBin, '<bin>'],
    [realpathSync(input.result.pathRepo), '<repo>'],
    [input.result.pathRepo, '<repo>'],
  ];
  // bun's own resolver words change with a bun bump; [case1] already proves the loader reads them
  const plain = input.result.stderr
    .replace(/\x1b\[[0-9;]*m/g, '')
    .replace(/"message": "ResolveMessage: [^"]*"/, '"message": "<bun resolver message>"');
  return masks.reduce((text, [path, mask]) => text.split(path).join(mask), plain);
};

describe('tokenizer absent under bun', () => {
  given('[case1] a layout with no js-tiktoken', () => {
    when('[t0] the built loader runs under the pinned bun', () => {
      const result = useBeforeAll(async () => runLoaderUnderBun());

      then('the probe exits 0 and reports a caught error', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).not.toContain('"outcome":"loaded"');
      });

      then('the error is the MalfunctionError that names the fix', () => {
        const caught = JSON.parse(result.stdout.trim()) as {
          name: string;
          message: string;
          text: string;
        };
        expect(caught.name).toEqual('MalfunctionError');
        expect(caught.message).toContain('js-tiktoken could not be loaded');
        expect(caught.text).toContain('pnpm install');
      });

      then('the loader message renders as snapshotted, as the probe reads it', () => {
        // the probe's error.message, not the frame a human reads: that is [case2], the real roles cost.
        // the stack names temp paths and lines, so it is left out
        const caught = JSON.parse(result.stdout.trim()) as { message: string };
        expect(caught.message.split(PATH_REPO).join('<repo>')).toMatchSnapshot();
      });
    });
  });

  given('[case2] a copy of the roles bundle, where no js-tiktoken resolves', () => {
    when('[t0] roles cost runs over a fresh brief', () => {
      const result = useBeforeAll(async () =>
        runCostOnCopiedBundle({ memo: 'cold' }),
      );

      then('it exits 1, a malfunction of the install', () => {
        expect(result.status).toEqual(1);
      });

      then('stderr names the absent module and the fix', () => {
        expect(result.stderr).toContain(
          'MalfunctionError: js-tiktoken could not be loaded, so tokens cannot be counted',
        );
        expect(result.stderr).toContain('with pnpm install or npm install');
        expect(result.stderr).toContain("Cannot find package 'js-tiktoken'");
      });

      then('the frame a human reads renders as snapshotted, its temp paths masked', () => {
        expect(asMaskedFrame({ result })).toMatchSnapshot();
      });
    });

    when('[t1] roles cost runs over a brief the memo already counted', () => {
      const result = useBeforeAll(async () =>
        runCostOnCopiedBundle({ memo: 'warm' }),
      );

      then('it exits 0: a memo hit never loads js-tiktoken', () => {
        expect(result.stderr).not.toContain('js-tiktoken could not be loaded');
        expect(result.status).toEqual(0);
      });
    });
  });
});
