import { now } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

import { genSampleMechGate } from '@src/.test/infra/genSampleMechGate';
import { genSampleSockPeer } from '@src/.test/infra/genSampleSockPeer';
import { genSampleSystemdUser } from '@src/.test/infra/genSampleSystemdUser';
import { daoMechSockLink } from '@src/access/daos/daoMechSockLink';
import { genMechTreePlaces } from '@src/domain.operations/mech/tree/genMechTreePlaces';

import { chmodSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { setMechSockEvent } from './setMechSockEvent';
import { setMechSocksAsked } from './setMechSocksAsked';

jest.setTimeout(60_000);

const TRIGG = 'sock://github.events' as const;
const SERIAL = '9f3ac21b-0000-4000-8000-000000000000';

const envWas = { ...process.env };

/** a repo whose sock is wherever the test links it to, and this person's own systemd to ask of it */
const useRepo = (slug: string) => {
  const made = useBeforeAll(async () => {
    const systemd = genSampleSystemdUser({ slug });
    const gate = await genSampleMechGate({ slug, files: {}, systemd });
    process.env = { ...envWas, ...gate.env };
    const { repo } = gate;
    const places = genMechTreePlaces({ gitroot: repo.gitroot });
    const context = {
      ...{ cli: repo.context, places, getNow: now },
      path: systemd.path,
    };
    return {
      ...{ gate, repo, context },
      link: (target: string): void =>
        daoMechSockLink.set.upsert({
          tree: places.tree.tree,
          trigg: TRIGG,
          target,
        }),
      send: (line: string, clone: string | null = null) =>
        setMechSockEvent({ recipient: { trigg: TRIGG, clone }, line }, context),
      refused: (): string[] =>
        gate
          .getAllLedgerRecords()
          .flatMap((record) =>
            record.kind === 'event-refused' ? [record.cause] : [],
          ),
    };
  });
  afterAll(() => {
    process.env = envWas;
    made.gate.teardown();
  });
  return made;
};

describe('setMechSockEvent', () => {
  given('[case1] a sock with someone at it', () => {
    const at = useRepo('sock-send');

    when('[t0] the first two are let go, as when it is at its most', () => {
      then('it is sent again till it is kept', async () => {
        const peer = await genSampleSockPeer({
          onLine: (_line, nth) => (nth < 3 ? 'close' : '{"kept":"gh:1"}'),
        });
        at.link(peer.path);
        expect(await at.send('{"exid":"gh:1","body":null}')).toEqual({
          reply: { word: 'kept', exid: 'gh:1', skipped: [] },
          checks: [],
        });
        expect(peer.heard).toHaveLength(3);
        await peer.teardown();
      });
    });

    when('[t1] json comes over many lines, for one clone', () => {
      then('it goes over the wire as one', async () => {
        const peer = await genSampleSockPeer({
          onLine: () => '{"kept":"gh:2"}',
        });
        at.link(peer.path);
        const event = { exid: 'gh:2', body: { pr: 42 } };
        await at.send(`${JSON.stringify(event, null, 2)}\n`, SERIAL);
        const [heard = ''] = peer.heard;
        expect(heard.startsWith(`for ${SERIAL} {`)).toEqual(true);
        expect(JSON.parse(heard.slice(heard.indexOf('{')))).toEqual(event);
        await peer.teardown();
      });
    });

    when('[t2] it could not be kept whole', () => {
      then('naught is sent, and it is on record', async () => {
        const peer = await genSampleSockPeer({ onLine: () => 'heard' });
        at.link(peer.path);
        expect(await at.send('{"exid":"gh:3"}')).toMatchObject({
          reply: { word: 'refused', cause: 'no-body', by: [] },
        });
        expect(peer.heard).toEqual([]);
        expect(at.refused()).toEqual(['no-body']);
        await peer.teardown();
      });
      then(
        'its sender hears why, though the disk takes no record',
        async () => {
          const ledger = join(at.gate.home, '.rhachet/ledger');
          const files = Array.from(readdirSync(ledger), (name) =>
            join(ledger, name),
          );
          for (const file of files) chmodSync(file, 0o400);
          try {
            expect(await at.send('{"exid":"gh:4"}')).toEqual({
              reply: { word: 'refused', cause: 'no-body', by: [] },
              checks: ['not-due'],
            });
          } finally {
            for (const file of files) chmodSync(file, 0o600);
          }
          expect(at.refused()).toEqual(['no-body']);
        },
      );
    });
  });

  given('[case2] no sock is there', () => {
    const at = useRepo('sock-none');

    when('[t0] no role declares one', () => {
      then('it is refused at once, and on record', async () => {
        const since = performance.now();
        expect(await at.send('{"exid":"gh:1","body":null}')).toMatchObject({
          reply: { word: 'refused', cause: 'no-sock' },
        });
        expect(performance.now() - since).toBeLessThan(5_000);
        expect(at.refused()).toEqual(['no-sock']);
        expect(
          await setMechSocksAsked({ triggs: [TRIGG, TRIGG] }, at.context),
        ).toEqual({ unheard: [TRIGG] });
      });
    });

    when('[t1] one is declared, and up a moment later', () => {
      then('its sender waits for it', async () => {
        at.repo.put('own', [
          'triggs:',
          '  sock:',
          `    - source: rhx get ${TRIGG} --output echo`,
          '      filter: null',
          '      invoke: rhx say.hello',
        ]);
        const peer = await genSampleSockPeer({
          onLine: () => '{"filtered":"gh:2"}',
        });
        const timer = setTimeout(() => at.link(peer.path), 1_000);
        expect(await at.send('{"exid":"gh:2","body":null}')).toMatchObject({
          reply: { word: 'filtered', exid: 'gh:2' },
        });
        clearTimeout(timer);
        await peer.teardown();
      });
    });
  });
});
