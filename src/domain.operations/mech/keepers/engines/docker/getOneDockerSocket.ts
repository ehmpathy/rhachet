import { z } from 'zod';

import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { getHomeDir } from '@src/infra/getHomeDir';
import { asJsonParsedOrNull } from '@src/infra/json/asJsonParsedOrNull';

import { createHash } from 'node:crypto';
import { join } from 'node:path';

/**
 * .what = where docker is asked: a socket of this host, or a docker that is elsewhere
 */
export type DockerSocket = { kind: 'here'; path: string } | { kind: 'remote' };

const schemaOfConfig = z.object({ currentContext: z.string().optional() });
const schemaOfContext = z.object({
  Endpoints: z.object({ docker: z.object({ Host: z.string() }) }),
});

/**
 * .what = the socket that this person's own `docker` would ask, by the same steps: `DOCKER_HOST`, then the
 *   context that is in use, then docker's own default
 * .why = read from docker's files, so a host with no `docker` on it costs no child process
 *
 * .note = a context that is named and isn't there leaves docker's default, which may not be there either
 */
export const getOneDockerSocket = (): DockerSocket => {
  const named = process.env['DOCKER_HOST'];
  if (named) return asDockerSocket({ host: named });

  const dir = process.env['DOCKER_CONFIG'] || join(getHomeDir(), '.docker');
  const config = schemaOfConfig.safeParse(
    getJsonOfFile({ path: join(dir, 'config.json') }),
  );
  const context =
    process.env['DOCKER_CONTEXT'] ||
    (config.success ? config.data.currentContext : undefined) ||
    'default';
  if (context === 'default') return DEFAULT;

  // docker names the dir of a context by the hash of its name
  const slug = createHash('sha256').update(context).digest('hex');
  const found = schemaOfContext.safeParse(
    getJsonOfFile({ path: join(dir, 'contexts/meta', slug, 'meta.json') }),
  );
  return found.success
    ? asDockerSocket({ host: found.data.Endpoints.docker.Host })
    : DEFAULT;
};

const DEFAULT: DockerSocket = { kind: 'here', path: '/var/run/docker.sock' };

const asDockerSocket = (input: { host: string }): DockerSocket => {
  const [, path] = /^unix:\/\/(.+)$/.exec(input.host) ?? [];
  return path ? { kind: 'here', path } : { kind: 'remote' };
};

const getJsonOfFile = (input: { path: string }): unknown =>
  asJsonParsedOrNull({ content: getFileContentOrNull(input) ?? '' });
