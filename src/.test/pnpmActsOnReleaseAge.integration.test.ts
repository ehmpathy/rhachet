import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { asNpmInstallFailureKind } from '@src/domain.operations/upgrade/asNpmInstallFailureKind';
import { ConstraintError } from 'helpful-errors';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';
import { genTarballOfPackage } from './infra/genTarballOfPackage';

const PKG = 'scene-pkg';
const RELEASE_AGE_MINUTES = '1440';

/**
 * .what = a registry of one package with two releases; the newest is `latest`, a minute old, and its file is not served
 * .why = the lag window of #978, as a scene: the packument names a release whose tarball answers 404
 */
const genSceneRegistry = async (): Promise<{
  server: Server;
  url: string;
}> => {
  const older = genTarballOfPackage({ name: PKG, version: '1.0.0' });
  const server = createServer((req, res) => {
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    if (req.url === `/${PKG}`) {
      res.setHeader('content-type', 'application/json');
      res.end(
        JSON.stringify({
          name: PKG,
          'dist-tags': { latest: '1.1.0' },
          time: {
            created: '2020-01-01T00:00:00.000Z',
            '1.0.0': '2020-01-01T00:00:00.000Z',
            '1.1.0': new Date(Date.now() - 60 * 1000).toJSON(),
          },
          versions: {
            '1.0.0': {
              name: PKG,
              version: '1.0.0',
              dist: {
                tarball: `${base}/${PKG}/-/${PKG}-1.0.0.tgz`,
                integrity: older.integrity,
              },
            },
            '1.1.0': {
              name: PKG,
              version: '1.1.0',
              dist: {
                tarball: `${base}/${PKG}/-/${PKG}-1.1.0.tgz`,
                integrity: `sha512-${Buffer.alloc(64).toString('base64')}`,
              },
            },
          },
        }),
      );
      return;
    }
    if (req.url === `/${PKG}/-/${PKG}-1.0.0.tgz`) {
      res.end(older.tarball);
      return;
    }
    res.statusCode = 404;
    res.end('not found');
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    server,
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
  };
};

/**
 * .what = one `pnpm add scene-pkg@latest` against the scene registry, in a fresh dir
 * .why = a real pnpm is the only witness of what it does with the release age
 */
const runPnpmAdd = async (input: {
  registry: string;
  dir: string;
  releaseAge: string | null;
}): Promise<{ status: number | null; output: string }> => {
  // fail fast where pnpm is absent, with the fix named
  const isPnpmOnPath =
    spawnSync('pnpm', ['--version'], { stdio: 'pipe' }).status === 0;
  if (!isPnpmOnPath)
    throw new ConstraintError('pnpm is required', {
      hint: 'install pnpm: corepack enable pnpm (or see https://pnpm.io/installation)',
    });

  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.npm_config_minimum_release_age;
  if (input.releaseAge) env.npm_config_minimum_release_age = input.releaseAge;
  writeFileSync(
    join(input.dir, 'package.json'),
    '{"name":"scene","version":"0.0.0"}',
  );
  const child = spawn(
    'pnpm',
    [
      'add',
      `${PKG}@latest`,
      `--registry=${input.registry}`,
      '--ignore-workspace',
    ],
    { cwd: input.dir, env },
  );
  const chunks: Buffer[] = [];
  child.stdout.on('data', (chunk: Buffer) => chunks.push(chunk));
  child.stderr.on('data', (chunk: Buffer) => chunks.push(chunk));
  const [status] = (await once(child, 'close')) as [number | null];
  return { status, output: Buffer.concat(chunks).toString('utf8') };
};

describe('pnpm acts on npm_config_minimum_release_age (#978)', () => {
  given('[case1] a registry whose latest release is a minute old and unserved', () => {
    const scene = useBeforeAll(genSceneRegistry);
    afterAll(() => scene.server.close());

    when('[t0] pnpm installs latest with the release age of the suites', () => {
      const dir = genTempDir({ slug: 'pnpm-release-age-on' });
      const run = useBeforeAll(async () =>
        runPnpmAdd({
          registry: scene.url,
          dir,
          releaseAge: RELEASE_AGE_MINUTES,
        }),
      );

      then('it lands the older release, and never meets the 404', () => {
        expect(run.output).not.toContain('404');
        expect(run.status).toEqual(0);
        const installed = JSON.parse(
          readFileSync(join(dir, 'node_modules', PKG, 'package.json'), 'utf8'),
        );
        expect(installed.version).toEqual('1.0.0');
      });
    });

    when('[t1] pnpm installs latest with the release age off (0)', () => {
      const dir = genTempDir({ slug: 'pnpm-release-age-off' });
      const run = useBeforeAll(async () =>
        runPnpmAdd({ registry: scene.url, dir, releaseAge: '0' }),
      );

      then('it meets the 404, so the age is the lever', () => {
        expect(run.status).not.toEqual(0);
        expect(run.output).toContain('404');
      });

      then('the classifier reads the real output as a release not yet served', () => {
        expect(asNpmInstallFailureKind({ output: run.output })).toEqual(
          'release-unserved',
        );
      });
    });
  });
});
