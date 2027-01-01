import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * .what = a unix socket with someone at it, who answers each line as the test says: a reply, or let go with none
 *
 * .note = its path is short, as a unix socket's may have 107 bytes at most
 */
export const genSampleSockPeer = async (input: {
  onLine: (line: string, nth: number) => string | 'close' | 'keep-silent';
}) => {
  // .tempdir.exempt = unix socket path cap; removed by the `teardown` that this returns, which its caller runs as its case ends
  const dir = mkdtempSync(join(tmpdir(), 'sock-'));
  const path = join(dir, 'peer.sock');
  const heard: string[] = [];
  const open = new Set<Socket>();
  const server = createServer((socket) => {
    open.add(socket);
    let text = '';
    socket.on('error', () => {});
    socket.on('close', () => open.delete(socket));
    socket.on('data', (part) => {
      text += part.toString('utf8');
      if (!text.endsWith('\n')) return;
      heard.push(text.slice(0, -1));
      const reply = input.onLine(text.slice(0, -1), heard.length);
      if (reply === 'keep-silent') return;
      if (reply === 'close') socket.destroy();
      if (reply !== 'close') socket.end(`${reply}\n`);
    });
  });
  await new Promise<void>((done) => server.listen(path, done));
  return {
    path,

    /** each line it was sent, whole */
    heard,
    teardown: async (): Promise<void> => {
      for (const socket of open) socket.destroy();
      await new Promise<void>((done) => server.close(() => done()));
      rmSync(dir, { recursive: true, force: true });
    },
  };
};
