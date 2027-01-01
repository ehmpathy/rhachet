import { asIsoTimeStamp } from 'iso-time';
import { genTempDir, given, then, when } from 'test-fns';

import { daoMechNotice } from '@src/access/daos/daoMechNotice';

import { setMechKeeperOutsideNotice } from './setMechKeeperOutsideNotice';

const SKILL = 'skill://repo=surfschool/role=surfer/skill=use.testdb';
const PEER = 'skill://repo=surfschool/role=surfer/skill=use.queue';
const [T1, T2, T3] = [
  asIsoTimeStamp('2026-12-29T14:00:01.000Z'),
  asIsoTimeStamp('2026-12-29T14:00:02.000Z'),
  asIsoTimeStamp('2026-12-29T14:00:03.000Z'),
];

const genScene = () => {
  const place = {
    tree: genTempDir({ slug: 'outside-notice' }),
    runtime: genTempDir({ slug: 'outside-notice-run' }),
  };
  return {
    place,
    getTold: () =>
      daoMechNotice.get
        .all({ place })
        .flatMap(({ notice }) => ('text' in notice ? [notice.text] : [])),
  };
};

describe('setMechKeeperOutsideNotice', () => {
  given('[case1] one call of a keeper after another', () => {
    const { place, getTold } = genScene();
    const of = { place, skill: SKILL };
    when('[t0] the second has aught outside too', () => {
      then('the newest alone is told', () => {
        setMechKeeperOutsideNotice({ ...of, text: 'one', occurredAt: T1 });
        setMechKeeperOutsideNotice({ ...of, text: 'two', occurredAt: T2 });
        expect(getTold()).toEqual(['two']);
      });
    });
    when('[t1] a later one has naught outside', () => {
      then('none is told any more, and a peer keeper keeps its own', () => {
        const ofPeer = { ...of, skill: PEER };
        setMechKeeperOutsideNotice({ ...ofPeer, text: 'its', occurredAt: T1 });
        setMechKeeperOutsideNotice({ ...of, text: null, occurredAt: T3 });
        expect(getTold()).toEqual(['its']);
      });
    });
  });

  given('[case2] two calls of one keeper that end at once', () => {
    when('[t0] the older one, with naught outside, is the last to look', () => {
      then('the word of the newer one is there still', () => {
        const { place, getTold } = genScene();
        const of = { place, skill: SKILL };
        setMechKeeperOutsideNotice({ ...of, text: 'two', occurredAt: T2 });
        setMechKeeperOutsideNotice({ ...of, text: null, occurredAt: T1 });
        expect(getTold()).toEqual(['two']);
      });
    });
    when('[t1] the older one, with aught outside, is the last to look', () => {
      then('the newer one alone is told', () => {
        const { place, getTold } = genScene();
        const of = { place, skill: SKILL };
        setMechKeeperOutsideNotice({ ...of, text: 'two', occurredAt: T2 });
        setMechKeeperOutsideNotice({ ...of, text: 'one', occurredAt: T1 });
        expect(getTold()).toEqual(['two']);
      });
    });
    when('[t2] the newer one is written between a look and a delete', () => {
      then('what the look found goes, and the newer one stays', () => {
        const { place, getTold } = genScene();
        const asNotice = (text: string, occurredAt: typeof T1) =>
          ({
            kind: 'process-outside',
            skill: SKILL,
            occurredAt,
            text,
          }) as const;
        daoMechNotice.set({ place, notice: asNotice('one', T1) });
        const looked = daoMechNotice.get.all({ place });
        daoMechNotice.set({ place, notice: asNotice('two', T2) });
        for (const one of looked) daoMechNotice.del(one);
        expect(getTold()).toEqual(['two']);
      });
    });
  });
});
