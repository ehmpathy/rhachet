import { genTempDir, given, then, when } from 'test-fns';

import { genSampleSockPeer } from '@src/.test/infra/genSampleSockPeer';

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getOneLineReplyOfSocket } from './getOneLineReplyOfSocket';

describe('getOneLineReplyOfSocket', () => {
  given('[case1] someone is there', () => {
    when('[t0] they answer', () => {
      then('their one line is the reply, a long one whole', async () => {
        const long = 'wave '.repeat(60_000);
        const peer = await genSampleSockPeer({ onLine: (line) => line });
        expect(
          await getOneLineReplyOfSocket({ ...peer, line: long, ms: 5_000 }),
        ).toEqual({ reply: long, lack: null });
        await peer.teardown();
      });
    });

    when('[t1] they let go with no word', () => {
      then('it is told apart from no one there', async () => {
        const peer = await genSampleSockPeer({ onLine: () => 'close' });
        expect(
          await getOneLineReplyOfSocket({ ...peer, line: 'ask', ms: 5_000 }),
        ).toEqual({ reply: null, lack: 'closed' });
        await peer.teardown();
      });
    });

    when('[t2] they say naught', () => {
      then('it is over at its time', async () => {
        const peer = await genSampleSockPeer({ onLine: () => 'keep-silent' });
        const since = performance.now();
        expect(
          await getOneLineReplyOfSocket({ ...peer, line: 'ask', ms: 200 }),
        ).toEqual({ reply: null, lack: 'late' });
        expect(performance.now() - since).toBeLessThan(2_000);
        await peer.teardown();
      });
    });
  });

  given('[case2] no one is there', () => {
    when('[t0] no file is, or one that is no socket', () => {
      then('each is absent', async () => {
        const dir = genTempDir({ slug: 'socket-reply' });
        writeFileSync(join(dir, 'file'), '');
        for (const name of ['none', 'file'])
          expect(
            await getOneLineReplyOfSocket({
              path: join(dir, name),
              line: 'ask',
              ms: 1_000,
            }),
          ).toEqual({ reply: null, lack: 'absent' });
      });
    });
  });
});
