import { genTempDir, given, then, when } from 'test-fns';

import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getFileCountOfDir } from './getFileCountOfDir';

describe('getFileCountOfDir', () => {
  given('[case1] a dir with files at two depths, and links', () => {
    const dir = genTempDir({ slug: 'file-count-of-dir' });
    writeFileSync(join(dir, 'a.md'), 'a');
    mkdirSync(join(dir, 'deep'));
    writeFileSync(join(dir, 'deep', 'b.md'), 'b');
    symlinkSync(join(dir, 'a.md'), join(dir, 'link.md'));
    symlinkSync(dir, join(dir, 'deep', 'parent'));

    when('[t0] its files are counted', () => {
      then('a link to a file counts, and a link to a parent is no loop', () => {
        expect(getFileCountOfDir({ dir })).toEqual(3);
      });
    });
  });
});
