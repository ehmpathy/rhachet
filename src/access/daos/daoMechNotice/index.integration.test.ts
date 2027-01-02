import { asIsoTimeStamp } from 'iso-time';
import { genTempDir, given, then, when } from 'test-fns';

import { MECH_CACHE_DIR } from '@src/domain.objects/mech/MECH_CACHE_DIR';
import type {
  MechNotice,
  MechNoticeOfInit,
  MechNoticeOfStrikes,
} from '@src/domain.objects/mech/MechNotice';

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { daoMechNotice } from '.';

const SKILL = 'skill://repo=ehmpathy/role=prioritizer/skill=eco.burn';
const occurredAt = asIsoTimeStamp('2026-12-29T14:00:00.000Z');
const OF_INIT: MechNoticeOfInit = {
  kind: 'init-failed',
  occurredAt,
  text: 'a',
};
const OF_STRIKES: MechNoticeOfStrikes = {
  kind: 'struck',
  occurredAt,
  skill: SKILL,
  trigg: 'cron://PT1H',
  invocations: ['0a1b2c3d-1-1', '0a1b2c3d-2-2'],
  clones: [null],
};
const NOTICES: MechNotice[] = [
  OF_INIT,
  {
    kind: 'invocation-unwatched',
    occurredAt,
    skill: SKILL,
    clone: null,
    text: 'b',
  },
  {
    kind: 'invocation-unwatched',
    occurredAt,
    skill: SKILL,
    clone: '1a2b3c4d-0000-4000-8000-000000000001',
    text: 'c',
  },
  { kind: 'write-lost', occurredAt, skill: SKILL, text: 'd' },
  { kind: 'keeper-ended', occurredAt, skill: SKILL, text: 'e' },
  { kind: 'process-outside', occurredAt, skill: SKILL, text: 'f' },
  OF_STRIKES,
];

const genPlace = () => ({
  tree: genTempDir({ slug: 'dao-notice' }),
  runtime: genTempDir({ slug: 'dao-notice-run' }),
});

describe('daoMechNotice', () => {
  given('[case1] a notice of each kind', () => {
    const place = genPlace();
    when('[t0] each is written, twice', () => {
      then(
        'there is one file per fact, by its kind and what it is about',
        () => {
          const paths = [...NOTICES, ...NOTICES].flatMap((notice) => [
            daoMechNotice.set({ place, notice }).path,
          ]);
          const names = [...new Set(paths)].flatMap((path) => [basename(path)]);
          expect(names).toHaveLength(NOTICES.length);
          expect(names).toMatchSnapshot();
          const found = daoMechNotice.get
            .all({ place })
            .flatMap((one) => [one.notice]);
          expect(found).toHaveLength(NOTICES.length);
          for (const notice of NOTICES) expect(found).toContainEqual(notice);
        },
      );
      then('one is gone once it was told, twice over', () => {
        const { path } = daoMechNotice.set({ place, notice: OF_INIT });
        daoMechNotice.del({ path });
        daoMechNotice.del({ path });
        expect(daoMechNotice.get.all({ place })).toHaveLength(
          NOTICES.length - 1,
        );
      });
    });
  });

  given('[case2] a cache dir that takes no file', () => {
    const place = genPlace();
    const dir = join(place.tree, MECH_CACHE_DIR);
    when('[t0] one is written', () => {
      then('it is in ram, and is found there', () => {
        mkdirSync(dirname(dir), { recursive: true });
        writeFileSync(dir, 'a file where the dir would be');
        const { path } = daoMechNotice.set({ place, notice: OF_INIT });
        expect(dirname(path)).toEqual(join(place.runtime, 'notices'));
        rmSync(dir);
        expect(daoMechNotice.get.all({ place })).toEqual([
          { path, notice: OF_INIT },
        ]);
      });
      then('on a box with no such ram either, it says so', () => {
        writeFileSync(dir, '');
        expect(() =>
          daoMechNotice.set({
            place: { tree: place.tree, runtime: null },
            notice: OF_INIT,
          }),
        ).toThrow('ENOTDIR');
      });
      then('a fault of ours is thrown, and never put in ram', () => {
        const tide = genPlace();
        expect(() =>
          daoMechNotice.set({
            place: { ...tide, tree: `${tide.tree}\0` },
            notice: OF_INIT,
          }),
        ).toThrow('null bytes');
        expect(daoMechNotice.get.all({ place: tide })).toEqual([]);
      });
    });
  });

  given('[case3] a file that is no notice', () => {
    const place = genPlace();
    when('[t0] all are read', () => {
      then('it is passed over', () => {
        const { path } = daoMechNotice.set({ place, notice: OF_INIT });
        const others: Record<string, string> = {
          'write-lost.cut': '{"kind":"write',
          'moon.a': JSON.stringify({ ...OF_INIT, kind: 'moon' }),
          'struck.none': JSON.stringify({ ...OF_STRIKES, invocations: [] }),
          '.init-failed.1.tmp': JSON.stringify(OF_INIT),
        };
        for (const [name, text] of Object.entries(others))
          writeFileSync(join(dirname(path), name), text);
        expect(daoMechNotice.get.all({ place })).toHaveLength(1);
      });
    });
  });
});
