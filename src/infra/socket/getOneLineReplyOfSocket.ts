import { type IsoDuration, toMilliseconds } from 'iso-time';

import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

import { connect } from 'node:net';

/**
 * .what = one line sent to a unix socket → the one line it says back, or why there is none
 *
 * .note = `absent`: no file is there, or no one listens at it, so naught was sent
 * .note = `closed`: whoever listens let us go with no reply. they may have read the line, or never begun
 * .note = `late`: no reply within `wait`. they may be at it yet
 */
export const getOneLineReplyOfSocket = (input: {
  path: string;
  line: string;
  wait: IsoDuration;
}): Promise<
  | { reply: string; lack: null }
  | { reply: null; lack: 'absent' | 'closed' | 'late' }
> =>
  new Promise((done, fail) => {
    const parts: Buffer[] = [];
    const socket = connect(input.path);
    const end = (lack: 'absent' | 'closed' | 'late' | null): void => {
      clearTimeout(timer);
      socket.destroy();
      const text = Buffer.concat(parts).toString('utf8');
      const at = text.indexOf('\n');
      done(
        lack === null && at >= 0
          ? { reply: text.slice(0, at), lack: null }
          : { reply: null, lack: lack ?? 'closed' },
      );
    };
    const timer = setTimeout(() => end('late'), toMilliseconds(input.wait));
    socket.on('connect', () => socket.write(`${input.line}\n`));
    socket.on('data', (part) => {
      parts.push(part);
      if (part.includes('\n')) end(null);
    });
    socket.on('end', () => end(null));
    socket.on('error', (error) => {
      const code = asErrnoCode({ error }) ?? '';
      if (['ENOENT', 'ECONNREFUSED', 'ENOTSOCK'].includes(code))
        return end('absent');

      // as many as may be there are there, or one of them died midway. what it said before that counts
      if (['EAGAIN', 'EPIPE', 'ECONNRESET'].includes(code)) return end(null);
      clearTimeout(timer);
      return fail(error);
    });
  });
