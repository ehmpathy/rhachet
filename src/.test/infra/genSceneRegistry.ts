import { once } from 'node:events';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { genTarballOfPackage } from './genTarballOfPackage';

/**
 * .what = a registry of one package on localhost, whose `latest` release names a tarball it does not serve
 * .why = the lag window of #978 as a scene: the packument names a release whose file answers 404, and a
 *   real package manager meets it with no network and no wait for npm to lag
 * .note = `older` is a served release of the same package; a package manager that skips a release for its
 *   age lands on it. `latest.ageMs` is how old `latest` looks to a release age
 */
export const genSceneRegistry = async (input: {
  name: string;
  latest: { version: string; ageMs: number };
  older: { version: string } | null;
}): Promise<{ server: Server; url: string }> => {
  const older = input.older
    ? genTarballOfPackage({ name: input.name, version: input.older.version })
    : null;
  const server = createServer((req, res) => {
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const tarballPathOf = (version: string): string =>
      `/${input.name}/-/${input.name}-${version}.tgz`;
    if (req.url === `/${input.name}`) {
      res.setHeader('content-type', 'application/json');
      res.end(
        JSON.stringify({
          name: input.name,
          'dist-tags': { latest: input.latest.version },
          time: {
            created: '2020-01-01T00:00:00.000Z',
            ...(input.older
              ? { [input.older.version]: '2020-01-01T00:00:00.000Z' }
              : {}),
            [input.latest.version]: new Date(
              Date.now() - input.latest.ageMs,
            ).toJSON(),
          },
          versions: {
            ...(input.older && older
              ? {
                  [input.older.version]: {
                    name: input.name,
                    version: input.older.version,
                    dist: {
                      tarball: `${base}${tarballPathOf(input.older.version)}`,
                      integrity: older.integrity,
                    },
                  },
                }
              : {}),
            [input.latest.version]: {
              name: input.name,
              version: input.latest.version,
              dist: {
                tarball: `${base}${tarballPathOf(input.latest.version)}`,
                integrity: `sha512-${Buffer.alloc(64).toString('base64')}`,
              },
            },
          },
        }),
      );
      return;
    }
    if (
      input.older &&
      older &&
      req.url === tarballPathOf(input.older.version)
    ) {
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
