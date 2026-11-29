import { genTempDir, given, then, when } from 'test-fns';

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { genFileAtomic } from './genFileAtomic';

describe('genFileAtomic', () => {
  given('[case1] a path with no file', () => {
    when('[t0] two writers findsert it, one after the other', () => {
      then(
        'the first is new, the second is not, and the first content stands',
        () => {
          const dir = genTempDir({ slug: 'genFileAtomic' });
          const path = join(dir, 'marker.json');
          const first = genFileAtomic({ path, content: 'first\n' });
          const second = genFileAtomic({ path, content: 'second\n' });
          expect(first).toEqual({ isNew: true });
          expect(second).toEqual({ isNew: false });
          expect(readFileSync(path, 'utf8')).toEqual('first\n');
        },
      );

      then('no temp file is left beside the target', () => {
        const dir = genTempDir({ slug: 'genFileAtomic' });
        const path = join(dir, 'marker.json');
        genFileAtomic({ path, content: 'a\n' });
        genFileAtomic({ path, content: 'b\n' });
        expect(readdirSync(dir)).toEqual(['marker.json']);
      });
    });
  });

  given('[case2] a path a peer wrote after the check, before the write', () => {
    when('[t0] the findsert runs', () => {
      then('it keeps the peer content, never overwrites it', () => {
        const dir = genTempDir({ slug: 'genFileAtomic' });
        const path = join(dir, 'marker.json');
        writeFileSync(path, 'peer\n');
        expect(genFileAtomic({ path, content: 'mine\n' })).toEqual({
          isNew: false,
        });
        expect(readFileSync(path, 'utf8')).toEqual('peer\n');
      });
    });
  });
});
