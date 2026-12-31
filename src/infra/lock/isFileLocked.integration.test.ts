import { genTempDir } from 'test-fns';

import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isFileLocked } from './isFileLocked';
import { withFileLock } from './withFileLock';

describe('isFileLocked', () => {
  const path = join(genTempDir({ slug: 'is-locked' }), 'one');

  test('one that isn’t there has no lock, and is not made', () => {
    expect(isFileLocked({ path })).toEqual(false);
    expect(existsSync(path)).toEqual(false);
  });

  test('it is locked for as long as a peer has it, and the ask leaves none', async () => {
    writeFileSync(path, '');
    expect(isFileLocked({ path })).toEqual(false);
    await withFileLock({ path, wait: 'PT5S' }, async () => {
      expect(isFileLocked({ path })).toEqual(true);
      expect(isFileLocked({ path })).toEqual(true);
    });
    expect(isFileLocked({ path })).toEqual(false);
  });
});
