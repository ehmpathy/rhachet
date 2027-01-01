import { genTempDir, given, then, when } from 'test-fns';

import { chmodSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isProgramOnPath } from './isProgramOnPath';

describe('isProgramOnPath', () => {
  given(
    '[case1] a dir with one program, and one file that none may run',
    () => {
      const dir = genTempDir({ slug: 'on-path' });
      writeFileSync(join(dir, 'paddle'), '#!/bin/sh\n');
      chmodSync(join(dir, 'paddle'), 0o755);
      writeFileSync(join(dir, 'notes'), '');
      chmodSync(join(dir, 'notes'), 0o644);

      when('[t0] each is asked for', () => {
        then(
          'only the program is there, wherever its dir is on the path',
          () => {
            for (const path of [dir, `/no/such/dir:${dir}`, `:${dir}:`])
              expect(isProgramOnPath({ program: 'paddle', path })).toEqual(
                true,
              );
            expect(isProgramOnPath({ program: 'notes', path: dir })).toEqual(
              false,
            );
            expect(isProgramOnPath({ program: 'fins', path: dir })).toEqual(
              false,
            );
          },
        );
      });

      when('[t1] the path has no dir in it', () => {
        then('naught is there, not even what the cwd has', () => {
          for (const path of ['', ':'])
            expect(isProgramOnPath({ program: 'bin/run', path })).toEqual(
              false,
            );
        });
      });
    },
  );
});
