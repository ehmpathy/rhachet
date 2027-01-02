import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';
import { asJsonParsedOrNull } from '@src/infra/json/asJsonParsedOrNull';

import { request } from 'node:http';

/**
 * .what = what docker said to one question
 *
 * .note = `absent`: no docker that this person may ask. `mute`: one is there, and gave no answer in time
 */
export type DockerAnswer =
  | { kind: 'said'; status: number; body: unknown }
  | { kind: 'absent' }
  | { kind: 'mute' };

/**
 * .what = one question to docker's api, by its socket
 *
 * .note = `signal` is the time that its caller has for all that it asks together, so many questions cost no
 *   more than one
 */
export const getOneDockerAnswer = (input: {
  socket: string;
  path: string;
  signal: AbortSignal;
}): Promise<DockerAnswer> =>
  new Promise((done) => {
    const { socket, path, signal } = input;
    const onError = (error: unknown): void =>
      done({
        kind: ['ENOENT', 'EACCES'].includes(asErrnoCode({ error }) ?? '')
          ? 'absent'
          : 'mute',
      });
    const asked = request(
      {
        socketPath: socket,
        path,
        signal,
        agent: false,
        headers: { host: 'docker' },
      },
      (back) => {
        const parts: Buffer[] = [];
        back.on('data', (part: Buffer) => parts.push(part));
        back.on('error', onError);
        back.on('end', () =>
          done({
            kind: 'said',
            status: back.statusCode ?? 0,
            body: asJsonParsedOrNull({
              content: Buffer.concat(parts).toString('utf8'),
            }),
          }),
        );
      },
    );
    asked.on('error', onError);
    asked.end();
  });
