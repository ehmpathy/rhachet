import { genTempDir, getError, given, then, when } from 'test-fns';

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isFileExecutable } from './isFileExecutable';

describe('isFileExecutable', () => {
  given('[case1] a file with the run bit, and one without', () => {
    const dir = genTempDir({ slug: 'is-file-executable' });
    const runs = join(dir, 'runs.sh');
    const plain = join(dir, 'plain.md');
    writeFileSync(runs, '#!/bin/sh\n', { mode: 0o755 });
    writeFileSync(plain, 'a note\n', { mode: 0o644 });

    when('[t0] each is asked of', () => {
      then('the one with the bit may be run', () => {
        expect(isFileExecutable({ path: runs })).toEqual(true);
      });
      then('the one without may not', () => {
        expect(isFileExecutable({ path: plain })).toEqual(false);
      });
    });
  });

  given('[case2] a dir, and an absent path', () => {
    const dir = genTempDir({ slug: 'is-file-executable-other' });
    mkdirSync(join(dir, 'sub'));

    when('[t0] each is asked of', () => {
      then('a dir may be entered and not run, so it is false', () => {
        expect(isFileExecutable({ path: join(dir, 'sub') })).toEqual(false);
      });
      then('an absent path is no refusal of access, so it throws', async () => {
        const error = await getError(async () =>
          isFileExecutable({ path: join(dir, 'gone.sh') }),
        );
        expect(error.message).toContain('ENOENT');
      });
    });
  });
});
