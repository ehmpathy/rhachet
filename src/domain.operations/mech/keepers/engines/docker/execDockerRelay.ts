import { z } from 'zod';

import { getFileStatOrNull } from '@src/infra/filesystem/getFileStatOrNull';
import { getOneUserRuntimeDir } from '@src/infra/host/getOneUserRuntimeDir';
import { asJsonParsedOrNull } from '@src/infra/json/asJsonParsedOrNull';

import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type RequestListener, request } from 'node:http';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Duplex } from 'node:stream';
import { asContainerCreateInBox } from './asContainerCreateInBox';
import { asContainersNamed } from './asContainersNamed';
import { delDockerRelayDirsOfDead } from './delDockerRelayDirsOfDead';

type Ask = Parameters<RequestListener>[0];
type Answer = Parameters<RequestListener>[1];

const CREATE = /^(\/v[\d.]+)?\/containers\/create(\?|$)/;

/** the kernel takes 108 bytes for the path of a socket, its end among them */
const SOCKET_PATH_MOST = 107;
const SOCKET = 'docker.sock';

const schemaOfList = z.array(z.object({ Id: z.string() }));

/**
 * .what = a stand-in for docker's socket, that puts each container started by way of it in one slice, and
 *   notes which ones its calls are about
 * .why = docker's daemon starts a container, never whoever asks it to. so a skill's containers would land
 *   outside its box, and no skill has to know of that (F351)
 *
 * .note = all but a create goes through as it came, with no bound on time: logs, a build, and an attach last
 *   as long as whoever asked for them likes
 * .note = its socket is in a dir that this person alone can enter, and `close` takes that away. one
 *   that died with no `close` has it taken away by the next
 */
export const execDockerRelay = async (input: {
  socket: string;
  slice: string;
}): Promise<{
  socket: string;

  /** by exid or by name, as the calls had it */
  getAllNamed: () => string[];
  close: () => Promise<void>;
}> => {
  const { socket: real, slice } = input;
  const named = new Set<string>();

  const pass = (ask: Ask, answer: Answer, body: string | null): void => {
    const about = asContainersNamed({ url: ask.url ?? '/' });
    const up = request(
      {
        socketPath: real,
        method: ask.method,
        path: ask.url,

        // told to close, docker may hang up once it has its answer, ahead of the last of our body: that
        //   write then fails, and the answer is lost. so the line is ours to end, and `agent: false` does it
        headers: { ...ask.headers, connection: 'keep-alive' },
        agent: false,
      },
      (back) => {
        answer.writeHead(back.statusCode ?? 502, back.headers);

        // `docker run` goes on once it has the head of a wait, whose body comes as the container ends
        answer.flushHeaders();
        const parts: Buffer[] = [];
        if (about.by === 'answer') {
          back.on('data', (part: Buffer) => parts.push(part));
          back.on('end', () => {
            const content = Buffer.concat(parts).toString('utf8');
            const list = schemaOfList.safeParse(
              asJsonParsedOrNull({ content }),
            );
            if (list.success) for (const one of list.data) named.add(one.Id);
          });
        }
        back.on('error', () => answer.destroy());
        back.pipe(answer);
      },
    );
    up.on('error', () => answer.destroy());

    // whoever asked for a log to follow may leave, and docker is to know
    answer.on('close', () => up.destroy());
    if (body === null) {
      ask.pipe(up);
      return;
    }

    // it was read whole, and is now of another length
    up.removeHeader('transfer-encoding');
    up.setHeader('content-length', Buffer.byteLength(body));
    up.end(body);
  };

  const server = createServer((ask, answer) => {
    const url = ask.url ?? '/';
    const about = asContainersNamed({ url });
    if (about.by === 'path') named.add(about.ref);
    if (ask.method !== 'POST' || !CREATE.test(url))
      return pass(ask, answer, null);
    const parts: Buffer[] = [];
    ask.on('data', (part: Buffer) => parts.push(part));
    ask.on('error', () => answer.destroy());
    ask.on('end', () => {
      const body = Buffer.concat(parts).toString('utf8');
      pass(ask, answer, asContainerCreateInBox({ body, slice }));
    });
  });

  // a build may send its files for longer than node would wait, and a call may come late on a line that is open
  server.requestTimeout = 0;
  server.timeout = 0;
  server.keepAliveTimeout = 0;

  // an attach, an exec, and a build's session turn their line into one of raw bytes, both ways
  const raw = new Set<Duplex>();
  server.on('upgrade', (ask: Ask, line: Duplex, head: Buffer) => {
    const about = asContainersNamed({ url: ask.url ?? '/' });
    if (about.by === 'path') named.add(about.ref);
    const up = connect({ path: real, allowHalfOpen: true }, () => {
      const lines = [`${ask.method} ${ask.url} HTTP/1.1`];
      for (let at = 0; at < ask.rawHeaders.length; at += 2)
        lines.push(`${ask.rawHeaders[at]}: ${ask.rawHeaders[at + 1]}`);
      up.write(`${lines.join('\r\n')}\r\n\r\n`);
      up.write(head);
      up.pipe(line);
      line.pipe(up);
    });
    const tie = (one: Duplex, other: Duplex): void => {
      raw.add(one);
      one.on('error', () => other.destroy());
      one.on('close', () => {
        raw.delete(one);
        other.destroy();
      });
    };
    tie(up, line);
    tie(line, up);
  });

  const dir = await genSocketDir();
  const socket = join(dir, SOCKET);
  await new Promise<void>((done, fail) => {
    server.once('error', fail);
    server.listen(socket, done);
  });
  return {
    socket,
    getAllNamed: () => [...named],
    close: async () => {
      const over = new Promise<void>((done) => server.close(() => done()));
      server.closeAllConnections();
      for (const one of raw) one.destroy();
      await over;
      rmSync(dir, { recursive: true, force: true });
    },
  };
};

/** a new dir, of this person's alone, whose path leaves room for a socket's name; and those of dead relays go */
const genSocketDir = async (): Promise<string> => {
  const at =
    [getOneUserRuntimeDir(), tmpdir()].find(
      (dir) =>
        dir !== null &&
        Buffer.byteLength(join(dir, 'rhachet.XXXXXX', SOCKET)) <=
          SOCKET_PATH_MOST &&
        getFileStatOrNull({ path: dir })?.isDirectory(),
    ) ?? '/tmp';
  await delDockerRelayDirsOfDead({ at, socket: SOCKET });
  return mkdtempSync(join(at, 'rhachet.'));
};
