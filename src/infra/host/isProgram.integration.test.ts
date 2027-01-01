import { genTempDir, given, then, when } from 'test-fns';

import { chmodSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isProgram } from './isProgram';

describe('isProgram', () => {
  given(
    '[case1] a file one may run, a file one may not, and a path with none',
    () => {
      const dir = genTempDir({ slug: 'is-program' });
      writeFileSync(join(dir, 'paddle'), '#!/bin/sh\n');
      chmodSync(join(dir, 'paddle'), 0o755);
      writeFileSync(join(dir, 'notes'), '');
      chmodSync(join(dir, 'notes'), 0o644);

      when('[t0] each is asked', () => {
        then('the file one may run is so', () => {
          expect(isProgram({ path: join(dir, 'paddle') })).toEqual(true);
        });

        then('the file one may not run is not', () => {
          expect(isProgram({ path: join(dir, 'notes') })).toEqual(false);
        });

        then('the path with none is not', () => {
          expect(isProgram({ path: join(dir, 'absent') })).toEqual(false);
        });
      });
    },
  );
});
