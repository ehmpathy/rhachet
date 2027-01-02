import { asIsoTimeStamp } from 'iso-time';
import { genTempDir, given, then, when } from 'test-fns';

import {
  mkdirSync,
  readdirSync,
  renameSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { daoMechNoticesTold, type MechNoticeTold } from '.';

const TOLD: MechNoticeTold[] = [
  {
    kind: 'fault',
    about: 'a\tb\nc \\ mech.yml',
    ...{ lastAsk: null, asks: 'one' },
  },
  { kind: 'events-failed', about: 'x', lastAsk: 'w1', asks: 'one' },
  { kind: 'events-failed', about: 'y', lastAsk: 'w2', asks: 'again' },
];

describe('daoMechNoticesTold', () => {
  given('[case1] what a turn was told', () => {
    const runtime = genTempDir({ slug: 'dao-told' });
    const ref = { runtime, whose: 'session/../1' };

    when('[t0] a draft of it is written', () => {
      then('no stop sees it, till the dispatcher has moved it', () => {
        const { draft, place } = daoMechNoticesTold.set.draft({
          ...{ ...ref, of: 'whole', told: TOLD },
        });
        expect(daoMechNoticesTold.get.one(ref)).toEqual(null);
        renameSync(draft, place);
        expect(daoMechNoticesTold.get.one(ref)).toEqual(TOLD);
        expect(readdirSync(join(runtime, 'told'))).toHaveLength(1);
      });
      then('two drafts of one stop are two files', () => {
        const paths = ['whole', 'brain'].flatMap((of) => [
          daoMechNoticesTold.set.draft({ ...ref, of, told: [] }).draft,
        ]);
        expect(new Set(paths).size).toEqual(2);
      });
    });

    when('[t1] all that no stop has written for a week is to go', () => {
      then('the old go, drafts too, and the young stay', () => {
        const own = genTempDir({ slug: 'dao-told-old' });
        const before = asIsoTimeStamp('2026-12-22T00:00:00.000Z');
        expect(
          daoMechNoticesTold.del.allBefore({ runtime: own, before }),
        ).toEqual({ gone: [] });
        const dir = join(own, 'told');
        mkdirSync(dir);
        for (const [name, day] of [
          ['old', '2026-12-21'],
          ['.old.whole.draft', '2026-12-21'],
          ['young', '2026-12-23'],
        ] as const) {
          writeFileSync(join(dir, name), '');
          utimesSync(join(dir, name), new Date(day), new Date(day));
        }
        expect(
          daoMechNoticesTold.del.allBefore({ runtime: own, before }),
        ).toEqual({ gone: ['.old.whole.draft', 'old'] });
        expect(readdirSync(dir)).toEqual(['young']);
      });
    });

    when('[t2] one line of it is no such line', () => {
      then('the others stand, and one cut short is none', () => {
        mkdirSync(join(runtime, 'told'), { recursive: true });
        writeFileSync(join(runtime, 'told', 'a'), 'moon\nfault\tx\nfault\ty');
        expect(daoMechNoticesTold.get.one({ runtime, whose: 'a' })).toEqual([
          { kind: 'fault', about: 'x', lastAsk: null, asks: 'one' },
        ]);
      });
    });
  });
});
