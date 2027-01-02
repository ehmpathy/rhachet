import { genTempDir, given, then, when } from 'test-fns';

import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isFileLocked } from './isFileLocked';
import { withFileLock } from './withFileLock';

describe('isFileLocked', () => {
  given('[case1] a path with no file', () => {
    const path = join(genTempDir({ slug: 'is-locked-none' }), 'one');

    when('[t0] it is asked whether that is locked', () => {
      then('it has no lock, and is not made', () => {
        expect(isFileLocked({ path })).toEqual(false);
        expect(existsSync(path)).toEqual(false);
      });
    });
  });

  given('[case2] a file that a peer has a lock on', () => {
    const path = join(genTempDir({ slug: 'is-locked-peer' }), 'one');
    writeFileSync(path, '');

    when('[t0] it is asked before, as, and after the peer has it', () => {
      then(
        'it is locked for as long as the peer has it, and the ask leaves none',
        async () => {
          expect(isFileLocked({ path })).toEqual(false);
          await withFileLock({ path, wait: 'PT5S' }, async () => {
            expect(isFileLocked({ path })).toEqual(true);
            expect(isFileLocked({ path })).toEqual(true);
          });
          expect(isFileLocked({ path })).toEqual(false);
        },
      );
    });
  });
});
