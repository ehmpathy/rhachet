import { genTempDir, given, then, when } from 'test-fns';

import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getOneSystemdUserDir } from './getOneSystemdUserDir';
import { isSystemdUnitMasked } from './isSystemdUnitMasked';

const envWas = { ...process.env };

describe('isSystemdUnitMasked', () => {
  given('[case1] a home with units of its own', () => {
    beforeAll(() => {
      process.env.HOME = genTempDir({ slug: 'unit-masked' });
      mkdirSync(getOneSystemdUserDir(), { recursive: true });
      const dir = getOneSystemdUserDir();
      symlinkSync('/dev/null', join(dir, 'masked.service'));
      symlinkSync('/bin/true', join(dir, 'linked.service'));
      writeFileSync(join(dir, 'plain.service'), '[Service]\n');
    });
    afterAll(() => {
      process.env = envWas;
    });

    when('[t0] each is asked of', () => {
      then('a link to /dev/null is masked', () => {
        expect(isSystemdUnitMasked({ unit: 'masked.service' })).toEqual(true);
      });
      then('a link to any other is not', () => {
        expect(isSystemdUnitMasked({ unit: 'linked.service' })).toEqual(false);
      });
      then('a plain file is not', () => {
        expect(isSystemdUnitMasked({ unit: 'plain.service' })).toEqual(false);
      });
      then('one that is not there is not', () => {
        expect(isSystemdUnitMasked({ unit: 'none.service' })).toEqual(false);
      });
    });
  });
});
