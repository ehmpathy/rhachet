import { given, then, useThen, when } from 'test-fns';

import { spawn } from 'node:child_process';
import { once } from 'node:events';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  utimesSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { delDockerRelayDirsOfDead } from './delDockerRelayDirsOfDead';

const SOCKET = 'docker.sock';

/** opens that socket, says so, and waits to be ended */
const LISTENER = `
require('node:net').createServer().listen(process.argv[1], () => process.stdout.write('up'));
setInterval(() => {}, 1000);
`;

const setMadeLongAgo = (dir: string): void => {
  const then = Date.now() / 1000 - 120;
  utimesSync(dir, then, then);
};

/** a socket in `dir` whose process was ended by a signal, so its file is there still */
const setSocketOfDead = async (dir: string): Promise<void> => {
  mkdirSync(dir);
  const child = spawn(process.execPath, ['-e', LISTENER, join(dir, SOCKET)], {
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await once(child.stdout, 'data');
  child.kill('SIGKILL');
  await once(child, 'exit');
};

describe('delDockerRelayDirsOfDead', () => {
  given('[case1] a dir of each kind, side by side', () => {
    when('[t0] a relay is about to make its own', () => {
      const left = useThen('the sweep ends well', async () => {
        // short, since the path of a socket has room for 107 bytes alone
        const at = mkdtempSync('/tmp/rhachet-sweep.');
        const server = createServer();
        try {
          await setSocketOfDead(join(at, 'rhachet.dead01'));
          setMadeLongAgo(join(at, 'rhachet.dead01'));
          await setSocketOfDead(join(at, 'rhachet.fresh1'));
          await setSocketOfDead(join(at, 'ab12cd34'));
          setMadeLongAgo(join(at, 'ab12cd34'));
          mkdirSync(join(at, 'rhachet.empty1'));
          setMadeLongAgo(join(at, 'rhachet.empty1'));
          mkdirSync(join(at, 'rhachet.alive1'));
          await new Promise<void>((done) =>
            server.listen(join(at, 'rhachet.alive1', SOCKET), done),
          );
          setMadeLongAgo(join(at, 'rhachet.alive1'));

          await delDockerRelayDirsOfDead({ at, socket: SOCKET });
          return { names: readdirSync(at).sort() };
        } finally {
          server.close();
          rmSync(at, { recursive: true, force: true });
        }
      });
      then('the dead one is gone, and no other', () => {
        expect(left.names).toEqual([
          // none of a relay's
          'ab12cd34',
          'rhachet.alive1',

          // no socket, so no word on whose it is
          'rhachet.empty1',

          // made this minute: its relay may be about to open it
          'rhachet.fresh1',
        ]);
      });
    });
  });
});
