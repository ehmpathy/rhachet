import { asIsoTimeStamp } from 'iso-time';
import { genTempDir, given, then, when } from 'test-fns';

import { genSampleMechStrike } from '@src/.test/assets/genSampleMechStrike';
import {
  MechQuarantineOrder,
  type MechQuarantineReach,
} from '@src/domain.objects/mech/MechQuarantineOrder';
import { MechQuarantineSnooze } from '@src/domain.objects/mech/MechQuarantineSnooze';

import {
  mkdirSync,
  readdirSync,
  rmSync,
  truncateSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { daoMechQuarantineOrder } from '.';
import type { MechQuarantinePlace } from './asMechQuarantineDir';
import { asMechQuarantineOrderPath } from './asMechQuarantineOrderPath';

const SKILL = 'skill://repo=ehmpathy/role=prioritizer/skill=eco.burn';
const OF_CALL = { skill: SKILL, trigg: 'call', clone: null };
const REACHES: Omit<MechQuarantineReach, 'tree'>[] = [
  OF_CALL,
  { skill: SKILL, trigg: null, clone: null },
  { skill: SKILL, trigg: 'cron://PT1H', clone: '1a2b-3c' },
  { skill: null, trigg: 'hook://brain.onStop', clone: null },
  {
    skill: 'skill://repo=all/role=all/skill=all',
    trigg: 'sock://all',
    clone: 'all',
  },
  {
    skill: 'shell://repo=a/role=b/file=inits/claude.hooks/x.sh',
    trigg: 'hook://brain.onTool',
    clone: null,
  },
  { skill: 'shell://repo=a/role=b/call=0a1b2c3d', trigg: null, clone: null },
];
const WHEN = asIsoTimeStamp('2026-12-29T14:00:00.000Z');
const BY = { actor: null, clone: 'c1' };

const genOrder = (
  reach: Omit<MechQuarantineReach, 'tree'>,
  tree: string | null,
): MechQuarantineOrder =>
  new MechQuarantineOrder({
    ...reach,
    tree,
    set: { occurredAt: WHEN, by: BY },
    grounds: { strikes: [genSampleMechStrike({ at: '14:00' })] },
    liftedBefore: null,
  });

describe('daoMechQuarantineOrder', () => {
  const home = genTempDir({ slug: 'dao-quarantine-home' });
  const homeWas = process.env.HOME;
  beforeAll(() => {
    process.env.HOME = home;
  });
  afterAll(() => {
    process.env.HOME = homeWas;
  });
  const tree = genTempDir({ slug: 'dao-quarantine' });
  const placeOf = (kind: 'tree' | 'grove'): MechQuarantinePlace =>
    kind === 'tree' ? { kind, tree } : { kind };
  const getAllReaches = (place: MechQuarantinePlace) =>
    daoMechQuarantineOrder.get.all({ place }).flatMap((one) => [one.reach]);

  given('[case1] an order of each reach, in each place', () => {
    for (const [index, kind] of (['tree', 'grove'] as const).entries())
      when(`[t${index}] it is set in the ${kind}`, () => {
        const place = placeOf(kind);
        then('it is read back by its reach, and among all', () => {
          for (const reach of REACHES) {
            const order = genOrder(reach, kind === 'tree' ? tree : null);
            daoMechQuarantineOrder.set({ place, reach, order });
            expect(
              daoMechQuarantineOrder.get.one({ place, reach }),
            ).toMatchObject({ reach, order });
          }
          const reaches = getAllReaches(place);
          expect(reaches).toHaveLength(REACHES.length);
          for (const reach of REACHES) expect(reaches).toContainEqual(reach);
        });
        then('its paths are as the gate has them', () => {
          const paths = REACHES.flatMap((reach) => [
            asMechQuarantineOrderPath({ place, reach, file: 'json' })
              .split('/quarantine/')
              .at(-1),
          ]);
          expect(paths).toMatchSnapshot();
        });
        then('one is gone once it is lifted, and its count with it', () => {
          const of = { place, reach: OF_CALL };
          daoMechQuarantineOrder.refused.append(of);
          daoMechQuarantineOrder.del(of);
          expect(daoMechQuarantineOrder.get.one(of)).toEqual(null);
          expect(daoMechQuarantineOrder.refused.get(of)).toEqual({
            count: 0,
            past: null,
          });
          expect(getAllReaches(place)).toHaveLength(REACHES.length - 1);
        });
      });
  });

  given('[case2] a marker that can not be read', () => {
    const place = placeOf('grove');
    const reach = { skill: SKILL, trigg: 'sock://broken', clone: null };
    const getPath = () =>
      asMechQuarantineOrderPath({ place, reach, file: 'json' });
    when('[t0] it is looked for', () => {
      then('it is there still, by whatever bytes it has', () => {
        const path = getPath();
        mkdirSync(dirname(path), { recursive: true });
        for (const text of ['', '{ "cut sho', 'null', '{"skill":1}']) {
          writeFileSync(path, text);
          const marker = { path, reach, order: null };
          expect(
            daoMechQuarantineOrder.get.one({ place, reach }),
          ).toMatchObject(marker);
          expect(
            daoMechQuarantineOrder.get
              .all({ place })
              .find((one) => one.path === path),
          ).toMatchObject(marker);
        }
      });
      then('a dir in its place counts too, as the gate has it', () => {
        rmSync(getPath());
        mkdirSync(getPath());
        expect(daoMechQuarantineOrder.get.one({ place, reach })).toMatchObject({
          order: null,
        });
      });
    });
  });

  given('[case3] an address too long for a file name', () => {
    const place = placeOf('tree');
    const reach = {
      skill: `shell://repo=a/role=b/file=${'deep/'.repeat(60)}x.sh`,
      trigg: 'call',
      clone: null,
    };
    when('[t0] it is quarantined', () => {
      then('its own text says whose it is, since its path was cut', () => {
        const order = genOrder(reach, tree);
        daoMechQuarantineOrder.set({ place, reach, order });
        const found = daoMechQuarantineOrder.get
          .all({ place })
          .find((one) => one.reach?.skill === reach.skill);
        expect(found).toMatchObject({ order: { skill: reach.skill } });
      });
    });
  });

  given('[case4] calls that were refused', () => {
    const of = {
      place: placeOf('tree'),
      reach: { skill: SKILL, trigg: null, clone: null },
    };
    when('[t0] each leaves its byte', () => {
      then('the size is the count, and says where it stopped', () => {
        for (let n = 0; n < 3; n++) daoMechQuarantineOrder.refused.append(of);
        expect(daoMechQuarantineOrder.refused.get(of)).toEqual({
          count: 3,
          past: null,
        });
        const path = asMechQuarantineOrderPath({ ...of, file: 'refused' });
        truncateSync(path, 1024 ** 2);
        daoMechQuarantineOrder.refused.append(of);
        daoMechQuarantineOrder.refused.append(of);
        expect(daoMechQuarantineOrder.refused.get(of)).toEqual({
          count: 1024 ** 2,
          past: 'most',
        });
      });
    });
  });

  given('[case5] a lift, and a snooze', () => {
    const place = placeOf('tree');
    const reach = OF_CALL;
    const getSnooze = (of: 'tree' | 'grove') =>
      daoMechQuarantineOrder.snooze.get({ tree, of, reach });
    when('[t0] none was written', () => {
      then('there is none', () => {
        expect(daoMechQuarantineOrder.lifted.get({ place, reach })).toBeNull();
        expect(getSnooze('tree')).toBeNull();
      });
    });
    when('[t1] each is written', () => {
      then('each is read back, and the grove has a snooze of its own', () => {
        const lifted = { occurredAt: WHEN, by: BY };
        daoMechQuarantineOrder.lifted.set({ place, reach, lifted });
        expect(daoMechQuarantineOrder.lifted.get({ place, reach })).toEqual(
          lifted,
        );
        const snooze = new MechQuarantineSnooze({
          range: {
            since: WHEN,
            until: asIsoTimeStamp('2026-12-29T14:15:00.000Z'),
          },
          by: BY,
          reason: 'on it',
        });
        daoMechQuarantineOrder.snooze.set({ tree, of: 'grove', reach, snooze });
        expect(getSnooze('tree')).toBeNull();
        expect(getSnooze('grove')).toEqual(snooze);
        daoMechQuarantineOrder.snooze.del({ tree, of: 'grove', reach });
        expect(getSnooze('grove')).toBeNull();
      });
    });
  });

  given('[case6] two worktrees with a link each, and one is deleted', () => {
    when('[t0] each is looked for', () => {
      then('the one that is there is found, and the other link goes', () => {
        const gone = genTempDir({ slug: 'dao-quarantine-gone' });
        daoMechQuarantineOrder.trees.set({ tree, tree8: '0a0a0a0a' });
        daoMechQuarantineOrder.trees.set({ tree, tree8: '0a0a0a0a' });
        daoMechQuarantineOrder.trees.set({ tree: gone, tree8: '0b0b0b0b' });
        expect(daoMechQuarantineOrder.trees.all()).toEqual([tree, gone]);
        rmSync(gone, { recursive: true, force: true });
        expect(daoMechQuarantineOrder.trees.all()).toEqual([tree]);
        expect(readdirSync(join(home, '.rhachet/quarantine/trees'))).toEqual([
          '0a0a0a0a',
        ]);

        // and a link is no marker
        const markers = daoMechQuarantineOrder.get.all({
          place: { kind: 'grove' },
        });
        expect(
          markers.filter((one) => one.path.includes('/trees/')),
        ).toHaveLength(0);
      });
    });
  });
});
