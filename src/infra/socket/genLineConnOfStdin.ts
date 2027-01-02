import type { IsoDuration } from 'iso-time';
import { toMilliseconds } from 'iso-time';

import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

import { closeSync, openSync, read, writeSync } from 'node:fs';

/**
 * .what = a connection that has one line to read and one to say
 */
export interface LineConn {
  /** its first line, with no line break; null where whoever is there said none in time */
  getLine: () => Promise<string | null>;

  /** one line to whoever is there. one that has left hears naught, and that is no fault */
  say: (line: string) => void;

  /** they read its end. twice is once */
  close: () => void;
}

/**
 * .what = the connection that systemd hands a wake as its fd 0
 * .why = that fd is a socket, both ways, and node would make a stream of it that is read only
 *
 * .note = once it is closed, fd 0 is `/dev/null`: no child gets the sender's connection, and no file opened later
 *   takes its number
 * .note = an end with no line break ends the line too, and one past `sizeMost` is cut there
 */
export const genLineConnOfStdin = (input: {
  wait: IsoDuration;
  sizeMost: number;
}): LineConn => {
  const open = { is: 'open' as 'open' | 'closed' };
  return {
    getLine: async () => {
      const parts: Buffer[] = [];
      let size = 0;
      const until = Date.now() + toMilliseconds(input.wait);
      while (size <= input.sizeMost) {
        const part = await readWithin({ ms: until - Date.now() });
        if (part === null) return null;
        if (part.length === 0) break;
        const end = part.indexOf('\n');
        parts.push(end < 0 ? part : part.subarray(0, end));
        size += part.length;
        if (end >= 0) break;
      }
      return Buffer.concat(parts).toString('utf8');
    },
    say: (line) => {
      try {
        const bytes = Buffer.from(`${line}\n`, 'utf8');
        let written = 0;
        while (written < bytes.length)
          written += writeSync(0, bytes.subarray(written));
      } catch (error) {
        if (!isGone(error)) throw error;
      }
    },
    close: () => {
      if (open.is === 'closed') return;
      open.is = 'closed';
      closeSync(0);
      openSync('/dev/null', 'r');
    },
  };
};

/** what comes next, empty at its end; null where the time is up, or they are gone */
const readWithin = (input: { ms: number }): Promise<Buffer | null> =>
  new Promise((done, fail) => {
    const timer = setTimeout(() => done(null), Math.max(0, input.ms));
    const buffer = Buffer.alloc(65_536);
    read(0, buffer, 0, buffer.length, null, (error, count) => {
      clearTimeout(timer);
      if (error && !isGone(error)) return fail(error);
      return done(error ? null : buffer.subarray(0, count));
    });
  });

const isGone = (error: unknown): boolean =>
  ['EPIPE', 'ECONNRESET'].includes(asErrnoCode({ error }) ?? '');
