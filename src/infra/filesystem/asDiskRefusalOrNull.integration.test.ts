import { genTempDir, getError, given, then, when } from 'test-fns';

import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asDiskRefusalOrNull } from './asDiskRefusalOrNull';

describe('asDiskRefusalOrNull', () => {
  given('[case1] a write that the disk would not take', () => {
    const dir = genTempDir({ slug: 'disk-refusal' });
    const closed = join(dir, 'closed');
    mkdirSync(closed);
    chmodSync(closed, 0o500);
    when('[t0] it is asked why', () => {
      then("it is the kernel's own words", async () => {
        for (const [path, code] of [
          ['/dev/full', 'ENOSPC'],
          [join(closed, 'x'), 'EACCES'],
          [dir, 'EISDIR'],
        ] as const) {
          const error = await getError(async () => writeFileSync(path, 'x'));
          expect(asDiskRefusalOrNull({ error })).toMatch(
            new RegExp(`^${code}: `),
          );
        }
      });
    });
  });

  given('[case2] any other fault', () => {
    when('[t0] it is asked why', () => {
      then('it is null, so that whoever asked throws it', async () => {
        const gone = await getError(async () =>
          writeFileSync('/no/such/dir/x', 'x'),
        );
        for (const error of [gone, new TypeError('ours'), null, 'text', {}])
          expect(asDiskRefusalOrNull({ error })).toEqual(null);
      });
    });
  });
});
