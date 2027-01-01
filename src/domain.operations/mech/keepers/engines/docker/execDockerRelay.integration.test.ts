import { given, then, useThen, when } from 'test-fns';

import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type IncomingMessage, request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execDockerRelay } from './execDockerRelay';

const ANSWER = '{"Id":"surf"}';

/** one call, as docker's cli makes it, and its answer */
const askOnce = (input: {
  socket: string;
}): Promise<{ code: number | undefined; body: string }> =>
  new Promise((done, fail) => {
    const ask = request(
      {
        socketPath: input.socket,
        method: 'POST',
        path: '/v1.48/containers/wave/exec',
        agent: false,
      },
      (answer) => {
        const parts: Buffer[] = [];
        answer.on('data', (part: Buffer) => parts.push(part));
        answer.on('error', fail);
        answer.on('end', () =>
          done({
            code: answer.statusCode,
            body: Buffer.concat(parts).toString('utf8'),
          }),
        );
      },
    );
    ask.on('error', fail);
    ask.write('{"Cmd":["echo","surf"]}');
    ask.end();
  });

/**
 * .note = docker answers a call once it has its json, and the last of the body may come later. where it was
 *   told to close, it hangs up in between now and then, about once in a thousand calls, and the answer is
 *   lost. a race is no test, so this proves its cause away: docker is never told to hang up
 */
describe('execDockerRelay', () => {
  given('[case1] a docker that keeps a line till it is told otherwise', () => {
    when('[t0] a call comes by way of the relay', () => {
      const seen = useThen('it comes through', async () => {
        // .tempdir.exempt = unix socket path cap
        const dir = mkdtempSync(join(tmpdir(), 'dk.'));
        const real = join(dir, 'real.sock');
        const told: IncomingMessage['headers'][] = [];
        const docker = createServer((ask, answer) => {
          told.push(ask.headers);
          ask.resume();
          ask.on('end', () => {
            answer.writeHead(201, { 'content-type': 'application/json' });
            answer.end(ANSWER);
          });
        });
        docker.keepAliveTimeout = 0;
        const ended = new Promise<string>((done) =>
          docker.on('connection', (line) =>
            line.on('close', () => done('by the relay')),
          ),
        );
        await new Promise<void>((done) => docker.listen(real, done));
        const relay = await execDockerRelay({
          socket: real,
          slice: 'surf.slice',
        });
        const answer = await askOnce({ socket: relay.socket });
        const late = setTimeout(() => docker.closeAllConnections(), 5_000);
        const began = Date.now();
        const lineEnded = await ended;
        clearTimeout(late);
        const waited = Date.now() - began;
        const named = relay.getAllNamed();
        await relay.close();
        docker.close();
        rmSync(dir, { recursive: true, force: true });
        return { answer, told, lineEnded, waited, named };
      });
      then('whoever asked has the whole answer', () => {
        expect(seen.answer).toEqual({ code: 201, body: ANSWER });
        expect(seen.named).toEqual(['wave']);
      });
      then('docker was not told to hang up after it', () => {
        expect(seen.told.flatMap(({ connection }) => [connection])).toEqual([
          'keep-alive',
        ]);
      });
      then('the relay ends that line itself, so none piles up', () => {
        expect(seen.lineEnded).toEqual('by the relay');
        expect(seen.waited).toBeLessThan(4_000);
      });
    });
  });
});
