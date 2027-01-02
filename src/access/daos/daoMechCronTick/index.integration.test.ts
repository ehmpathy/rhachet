import {
  asIsoTimeStamp,
  type IsoTimeStamp,
  toMillisecondsSinceEpoch,
} from 'iso-time';
import { genTempDir, given, then, when } from 'test-fns';

import { MECH_CACHE_DIR } from '@src/domain.objects/mech/MECH_CACHE_DIR';

import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { daoMechCronTick } from '.';

const at = (hour: string): IsoTimeStamp =>
  asIsoTimeStamp(`2026-05-04T${hour}:00:00.000Z`);

describe('daoMechCronTick', () => {
  given('[case1] a cron of a worktree', () => {
    const ref = { tree: genTempDir({ slug: 'cron-tick' }), trigg8: 'aaaaaaaa' };
    const path = join(ref.tree, MECH_CACHE_DIR, 'ticks', ref.trigg8);
    const expectTick = (tick: IsoTimeStamp | null): void => {
      const { tick: found } = daoMechCronTick.get(ref);
      expect(found && toMillisecondsSinceEpoch(found)).toEqual(
        tick && toMillisecondsSinceEpoch(tick),
      );
    };

    when('[t0] it is installed, and then again', () => {
      then('the first tick stays', () => {
        expectTick(null);
        daoMechCronTick.set.findsert({ ...ref, tick: at('07') });
        daoMechCronTick.set.findsert({ ...ref, tick: at('09') });
        expectTick(at('07'));
      });
    });

    when('[t1] a wake writes one', () => {
      then('it goes forward, and never back', () => {
        daoMechCronTick.set.upsert({ ...ref, tick: at('08') });
        expectTick(at('08'));
        daoMechCronTick.set.upsert({ ...ref, tick: at('06') });
        expectTick(at('08'));
      });
    });

    when('[t2] its file has no time in it', () => {
      then('it is as one that is gone, and is written anew', () => {
        writeFileSync(path, 'half a li');
        expectTick(null);
        daoMechCronTick.set.findsert({ ...ref, tick: at('10') });
        expectTick(at('10'));
      });
    });

    when('[t3] its cron goes', () => {
      then('so does it', () => {
        daoMechCronTick.del(ref);
        expect(existsSync(path)).toEqual(false);
        daoMechCronTick.del(ref);
      });
    });
  });
});
