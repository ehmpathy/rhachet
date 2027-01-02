import { toMilliseconds } from 'iso-time';
import { genTempDir, given, then, when } from 'test-fns';

import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';

import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { connect, createServer, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// each wake is a node of its own
jest.setTimeout(30_000);

const PROGRAM = [
  `const { genLineConnOfStdin } = require(${JSON.stringify(join(__dirname, 'genLineConnOfStdin'))});`,
  `const [wait, sizeMost] = process.argv.slice(1);`,
  `const conn = genLineConnOfStdin({ wait, sizeMost: Number(sizeMost) });`,
  `conn.getLine().then((line) => {`,
  `  conn.say(line === null ? 'none came' : line.length > 99 ? 'a long one' : 'heard ' + line);`,
  `  conn.close();`,
  `  conn.close();`,
  `  process.stdout.write(require('node:fs').readlinkSync('/proc/self/fd/0'));`,
  `  process.exit(0);`,
  `});`,
].join('\n');

const dirs: string[] = [];
afterAll(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

/** as systemd does it: whoever connects is the fd 0 of a process of their own */
const askOneWake = async (input: {
  wait?: string;
  sizeMost?: number;

  /** what is run in place of the program above */
  program?: string[];
  onConnect: (socket: Socket) => void;
}): Promise<{ said: string; exit: number | null; fd0: string }> => {
  // .tempdir.exempt = unix socket path cap; removed by this file's afterAll
  const dir = mkdtempSync(join(tmpdir(), 'conn-'));
  dirs.push(dir);
  const path = join(dir, 'sock');
  const server = createServer({ pauseOnConnect: true });
  await new Promise<void>((done) => server.listen(path, done));
  const accepted = once(server, 'connection');
  const client = connect({ path, allowHalfOpen: true });
  const heard: Buffer[] = [];
  client.on('data', (part: Buffer) => heard.push(part));
  client.on('error', () => {});
  const [conn] = await accepted;
  const [program = '', ...args] = input.program ?? [
    process.execPath,
    '-r',
    'tsx/cjs',
    '-e',
    PROGRAM,
    input.wait ?? 'PT10S',
    String(input.sizeMost ?? 65_536),
  ];
  const child = spawn(program, args, { stdio: [conn, 'pipe', 'inherit'] });
  conn.destroy();
  const out: Buffer[] = [];
  child.stdout?.on('data', (part: Buffer) => out.push(part));
  const closed = once(client, 'close');
  input.onConnect(client);
  const [exit] = await once(child, 'close');
  client.end();
  await closed;
  server.close();
  return {
    said: Buffer.concat(heard).toString('utf8'),
    exit,
    fd0: Buffer.concat(out).toString('utf8'),
  };
};

describe('genLineConnOfStdin', () => {
  given('[case1] a sender that is there', () => {
    when('[t0] it says a line, and more behind it', () => {
      then('the line is heard, and it hears one back', async () => {
        const { said, exit, fd0 } = await askOneWake({
          onConnect: (socket) => socket.write('hang ten\nand more'),
        });
        expect(said).toEqual('heard hang ten\n');
        expect(exit).toEqual(0);

        // once closed, no child gets the connection
        expect(fd0).toEqual('/dev/null');
      });
    });

    when('[t1] its line comes in parts, and ends with no line break', () => {
      then('it is heard whole', async () => {
        const { said } = await askOneWake({
          onConnect: (socket) => {
            socket.write('hang ');
            setTimeout(() => socket.end('ten'), 100);
          },
        });
        expect(said).toEqual('heard hang ten\n');
      });
    });

    when('[t2] its line has no end, and is past the most', () => {
      then('it is not waited for', async () => {
        const { said } = await askOneWake({
          sizeMost: 1_000,
          onConnect: (socket) => socket.write('wave '.repeat(1_000)),
        });
        expect(said).toEqual('a long one\n');
      });
    });

    when('[t3] it says naught', () => {
      then('it is over at its time, and is told so', async () => {
        const { said } = await askOneWake({
          wait: 'PT0.2S',

          // node waits for its read to end before it exits, so the sender leaves once it was told
          onConnect: (socket) => socket.once('data', () => socket.end()),
        });
        expect(said).toEqual('none came\n');
      });
    });
  });

  given('[case2] a sender that left', () => {
    when('[t0] it is answered', () => {
      then('that is no fault', async () => {
        const { said, exit } = await askOneWake({
          onConnect: (socket) => {
            socket.write('hang ten\n');
            socket.destroy();
          },
        });
        expect(said).toEqual('');
        expect(exit).toEqual(0);
      });
    });
  });

  given('[case3] the wake itself, as it is compiled', () => {
    when('[t0] whoever connects says naught, and stays', () => {
      then('it is over at its time all the same', async () => {
        const since = performance.now();
        const { said, exit } = await askOneWake({
          program: [
            join(process.cwd(), 'bin', 'run.bun'),
            'mech',
            'wake',
            '--trigg',
            'sock://no.one',
            '--tree',
            genTempDir({ slug: 'silent-sender', git: true }),
          ],
          onConnect: () => {},
        });
        const { sockReplyWait } = MECH_BUILTIN_LIMITS.socks;
        const waitedMs = performance.now() - since;
        expect(waitedMs).toBeGreaterThan(toMilliseconds(sockReplyWait) - 100);
        expect(said).toEqual('');
        expect(exit).toEqual(0);
      });
    });
  });
});
