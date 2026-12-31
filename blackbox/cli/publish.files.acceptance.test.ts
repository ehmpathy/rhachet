import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const PATH_REPO = resolve(__dirname, '../..');

/**
 * .what = packs this repo as pnpm would publish it, and returns the paths the tarball carries
 * .why = the bytecode bundles are gitignored build outputs; if the packlist drops them, the
 *        dispatcher falls to `run.jit` with no error, so only a read of the pack catches it
 */
const getPackedPaths = (): string[] => {
  // pnpm is required: tests never invoke npm (rule.forbid.npm-in-tests)
  const isPnpmOnPath =
    spawnSync('pnpm', ['--version'], { stdio: 'pipe' }).status === 0;
  if (!isPnpmOnPath)
    throw new ConstraintError('pnpm is required to pack the release', {
      hint: 'install pnpm: corepack enable pnpm (or see https://pnpm.io/installation)',
    });

  // the bundles must be built; an unbuilt tree packs without them, and every check below misreads it
  for (const file of [
    'bin/run.bun.rhachet-run.js.jsc',
    'bin/run.bun.rhachet-roles.js.jsc',
  ])
    if (!existsSync(join(PATH_REPO, file)))
      throw new ConstraintError('the bytecode bundles are not built', {
        hint: 'build them: npm run build:compile',
        file,
      });

  // pack into a temp dir; scripts off, so no build or init runs inside the pack
  const destination = genTempDir({ slug: 'publish-files-pack' });
  const result = spawnSync(
    'pnpm',
    [
      'pack',
      '--pack-destination',
      destination,
      '--config.ignore-scripts=true',
      '--json',
    ],
    { cwd: PATH_REPO, encoding: 'utf-8' },
  );
  if (result.status !== 0)
    throw new MalfunctionError('pnpm pack failed', {
      status: result.status,
      stderr: result.stderr,
    });

  // read the packed file list from the json report
  const report = JSON.parse(result.stdout) as { files: Array<{ path: string }> };
  return report.files.map((file) => file.path);
};

describe('published files', () => {
  given('[case1] the repo, built', () => {
    when('[t0] it is packed for publish', () => {
      const pack = useBeforeAll(async () => ({ paths: getPackedPaths() }));

      then('the pack carries the source and bytecode of both bundles', () => {
        expect(pack.paths).toContain('bin/run.bun.rhachet-run.js');
        expect(pack.paths).toContain('bin/run.bun.rhachet-run.js.jsc');
        expect(pack.paths).toContain('bin/run.bun.rhachet-roles.js');
        expect(pack.paths).toContain('bin/run.bun.rhachet-roles.js.jsc');
      });

      then('the pack carries the dispatcher it runs them through', () => {
        expect(pack.paths).toContain('bin/run.bun');
        expect(pack.paths).toContain('bin/run.jit');
      });

      then('the bin dir file list matches the snapshot, so an added or dropped file shows in review', () => {
        // names only: the bytes move on every src change, and the 20MiB bar below guards them (F16)
        const pathsInBin = pack.paths
          .filter((path) => path.startsWith('bin/'))
          .sort();
        expect(pathsInBin).toMatchSnapshot();
      });

      then('the bin dir ships no source-map file and no runtime binary', () => {
        const pathsInBin = pack.paths.filter((path) => path.startsWith('bin/'));
        expect(pathsInBin.filter((path) => path.endsWith('.map'))).toEqual([]);
        expect(pathsInBin.filter((path) => path.endsWith('.bc'))).toEqual([]);
      });

      then('js-tiktoken stays external: required by name, its rank table never inlined', () => {
        // the rank table is ~5.6M of the size bar; an inline of it fails the bar, so assert it apart
        const sourceRoles = readFileSync(
          join(PATH_REPO, 'bin/run.bun.rhachet-roles.js'),
          'utf-8',
        );
        const sourceRun = readFileSync(
          join(PATH_REPO, 'bin/run.bun.rhachet-run.js'),
          'utf-8',
        );
        expect(sourceRoles).toContain('require("js-tiktoken")');
        expect(sourceRoles).not.toContain('"pat_str"');
        expect(sourceRun).not.toContain('"pat_str"');
      });

      then('the bin dir ships under the 20MiB a release may add', () => {
        const bytesByPath = pack.paths
          .filter((path) => path.startsWith('bin/'))
          .reduce<Record<string, number>>(
            (sum, path) => ({
              ...sum,
              [path]: statSync(join(PATH_REPO, path)).size,
            }),
            {},
          );
        const bytesInBin = Object.values(bytesByPath).reduce(
          (sum, bytes) => sum + bytes,
          0,
        );

        // over the bar: name each file's bytes and the two levers, so the fail is actionable
        if (bytesInBin >= 20 * 1024 * 1024)
          throw new ConstraintError('the bin dir ships over the 20MiB bar', {
            bytesInBin,
            bytesByPath,
            hint: 'mark a heavy dependency --external in build:compile:bun:*, or raise the bar in the wish',
          });
        expect(bytesInBin).toBeLessThan(20 * 1024 * 1024);
      });
    });
  });
});
