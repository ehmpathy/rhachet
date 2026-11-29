import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import {
  existsSync,
  readdirSync,
  readFileSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { delIntakeLock } from './delIntakeLock';
import { genIntakeLock } from './genIntakeLock';

/**
 * .what = a fresh dir with the path of one lock in it
 */
const genScene = () => {
  const dir = genTempDir({ slug: 'intake-lock' });
  return { dir, lockPath: join(dir, 'lock.abc') };
};

describe('genIntakeLock', () => {
  given('[case1] no lock yet', () => {
    const scene = useBeforeAll(async () => genScene());

    when('[t0] a capture takes the lock', () => {
      const outcome = useBeforeAll(async () => ({
        taken: genIntakeLock({
          lockPath: scene.lockPath,
          token: 'tok-a',
          nowMs: Date.now(),
        }),
      }));

      then('it is taken, under its own token', () => {
        expect(outcome.taken).toEqual(true);
        expect(readFileSync(scene.lockPath, 'utf-8')).toEqual('tok-a');
      });
    });

    when('[t1] a second capture asks while the lock is fresh', () => {
      const outcome = useBeforeAll(async () => ({
        taken: genIntakeLock({
          lockPath: scene.lockPath,
          token: 'tok-b',
          nowMs: Date.now(),
        }),
      }));

      then('it is refused, and the lock stays with its owner', () => {
        expect(outcome.taken).toEqual(false);
        expect(readFileSync(scene.lockPath, 'utf-8')).toEqual('tok-a');
      });
    });
  });

  given('[case2] a lock older than a minute, left by a crashed capture', () => {
    const scene = useBeforeAll(async () => {
      const paths = genScene();
      writeFileSync(paths.lockPath, 'tok-crashed');
      const old = new Date(Date.now() - 120_000);
      utimesSync(paths.lockPath, old, old);
      return paths;
    });

    when('[t0] a capture asks', () => {
      const outcome = useBeforeAll(async () => ({
        taken: genIntakeLock({
          lockPath: scene.lockPath,
          token: 'tok-c',
          nowMs: Date.now(),
        }),
      }));

      then('it claims the lock under its own token', () => {
        expect(outcome.taken).toEqual(true);
        expect(readFileSync(scene.lockPath, 'utf-8')).toEqual('tok-c');
      });

      then('no aside file of the claim is left', () => {
        expect(readdirSync(scene.dir)).toEqual(['lock.abc']);
      });
    });

    when('[t1] a second reclaimer asks with a stale clock', () => {
      const outcome = useBeforeAll(async () => ({
        taken: genIntakeLock({
          lockPath: scene.lockPath,
          token: 'tok-d',
          nowMs: Date.now(),
        }),
      }));

      then('it is refused: the claim of the first stands', () => {
        expect(outcome.taken).toEqual(false);
        expect(readFileSync(scene.lockPath, 'utf-8')).toEqual('tok-c');
      });
    });
  });
});

describe('delIntakeLock', () => {
  given('[case1] a lock another capture owns', () => {
    const scene = useBeforeAll(async () => {
      const paths = genScene();
      writeFileSync(paths.lockPath, 'tok-successor');
      return paths;
    });

    when('[t0] a capture that outlived its own lock releases', () => {
      useBeforeAll(async () => {
        delIntakeLock({ lockPath: scene.lockPath, token: 'tok-elder' });
        return {};
      });

      then("the successor's lock is left whole", () => {
        expect(readFileSync(scene.lockPath, 'utf-8')).toEqual('tok-successor');
      });
    });

    when('[t1] the owner releases', () => {
      useBeforeAll(async () => {
        delIntakeLock({ lockPath: scene.lockPath, token: 'tok-successor' });
        return {};
      });

      then('the lock is gone', () => {
        expect(existsSync(scene.lockPath)).toEqual(false);
      });
    });

    when('[t2] the owner releases again', () => {
      then('it is a no-op', () => {
        expect(() =>
          delIntakeLock({ lockPath: scene.lockPath, token: 'tok-successor' }),
        ).not.toThrow();
      });
    });
  });
});
