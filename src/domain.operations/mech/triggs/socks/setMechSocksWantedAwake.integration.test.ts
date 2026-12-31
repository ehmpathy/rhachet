import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleMechTriggInstalled } from '@src/.test/assets/genSampleMechTriggs';
import { genSampleSockPeer } from '@src/.test/infra/genSampleSockPeer';
import { daoMechRoomWanted } from '@src/access/daos/daoMechRoomWanted';
import { daoMechSockLink } from '@src/access/daos/daoMechSockLink';
import { asMechUnitTexts } from '@src/domain.operations/mech/triggs/units/asMechUnitTexts';

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setMechSocksWantedAwake } from './setMechSocksWantedAwake';

const TRIGG = 'sock://github.events';
const WIDTH = 'skill://repo=.this/role=any/skill=say.hello';
const OTHER = 'skill://repo=.this/role=any/skill=use.testdb';

describe('setMechSocksWantedAwake', () => {
  given('[case1] a sock’s trigg that waits for a place', () => {
    const homeWas = process.env.HOME;
    const made = useBeforeAll(async () => {
      const home = genTempDir({ slug: 'sock-awake-home' });
      const dir = genTempDir({ slug: 'sock-awake-run' });
      const tree = genTempDir({ slug: 'sock-awake' });
      process.env.HOME = home;
      const units = join(home, '.config', 'systemd', 'user');
      mkdirSync(units, { recursive: true });
      const of = { tree, tree8: 'c0c0c0c0', dir };
      for (const { name, text } of asMechUnitTexts({
        tree: of,
        unit: {
          kind: 'sock',
          trigg: TRIGG,
          triggs: [genSampleMechTriggInstalled({ trigg8: 'aaaaaaaa' })],
        },
        path: '/bin',
      }))
        writeFileSync(join(units, name), text);
      const peer = await genSampleSockPeer({ onLine: () => 'heard' });
      daoMechSockLink.set.upsert({ tree, trigg: TRIGG, target: peer.path });
      return { tree: of, peer };
    });
    afterAll(async () => {
      process.env.HOME = homeWas;
      await made.peer.teardown();
    });
    const want = (trigg8: string, width: string): void =>
      daoMechRoomWanted.set.findsert({
        ...{ runtime: made.tree.dir, width, trigg8 },
        invocation: null,
      });
    const namesOf = (): string[] =>
      daoMechRoomWanted.get
        .all({ runtime: made.tree.dir })
        .flatMap(({ trigg8 }) => [trigg8]);

    when('[t0] a place frees at some other width', () => {
      then('no one is told', async () => {
        want('aaaaaaaa', WIDTH);
        expect(
          await setMechSocksWantedAwake({ widths: [OTHER] }, made),
        ).toEqual({ told: [] });
        expect(made.peer.heard).toEqual([]);
      });
    });

    when('[t1] one frees at its own', () => {
      then('its sock is told, and its name stays for the wake', async () => {
        expect(
          await setMechSocksWantedAwake({ widths: [WIDTH, OTHER] }, made),
        ).toEqual({ told: ['aaaaaaaa'] });
        expect(made.peer.heard).toEqual(['room aaaaaaaa']);
        expect(namesOf()).toEqual(['aaaaaaaa']);
      });
    });

    when('[t2] a name there is of a trigg that is gone', () => {
      then('that name goes, and no one is told of it', async () => {
        want('bbbbbbbb', WIDTH);
        expect(
          await setMechSocksWantedAwake({ widths: [WIDTH] }, made),
        ).toEqual({ told: ['aaaaaaaa'] });
        expect(namesOf()).toEqual(['aaaaaaaa']);
      });
    });
  });
});
