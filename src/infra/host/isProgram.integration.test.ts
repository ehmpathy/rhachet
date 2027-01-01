import { genTempDir } from 'test-fns';

import { chmodSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isProgram } from './isProgram';

describe('isProgram', () => {
  const dir = genTempDir({ slug: 'is-program' });

  it('is so of a file one may run, and of no other', () => {
    writeFileSync(join(dir, 'paddle'), '#!/bin/sh\n');
    chmodSync(join(dir, 'paddle'), 0o755);
    writeFileSync(join(dir, 'notes'), '');
    chmodSync(join(dir, 'notes'), 0o644);
    expect(isProgram({ path: join(dir, 'paddle') })).toEqual(true);
    expect(isProgram({ path: join(dir, 'notes') })).toEqual(false);
    expect(isProgram({ path: join(dir, 'absent') })).toEqual(false);
  });
});
