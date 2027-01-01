import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getOneRoleHomeRepo } from './getOneRoleHomeRepo';

describe('getOneRoleHomeRepo', () => {
  const gitroot = genTempDir({ slug: 'role-home' });
  const setPackage = (name: string, content: string): void => {
    const root = join(gitroot, 'node_modules', name);
    mkdirSync(root, { recursive: true });
    writeFileSync(join(root, 'package.json'), content);
  };
  const getHome = (repo: string) =>
    getOneRoleHomeRepo({ ref: { repo }, gitroot });

  given('[case1] a role of this repo', () => {
    when('[t0] its home is asked for', () => {
      then('it is here', () => {
        expect(getHome('.this')).toEqual({ kind: 'here' });
      });
    });
  });

  given('[case2] a role of a package', () => {
    useBeforeAll(async () => {
      setPackage(
        'rhachet-roles-tide',
        '{"repository":{"type":"git","url":"git+https://github.com/surfschool/tide.git"}}',
      );
      setPackage(
        'rhachet-roles-wave',
        '{"repository":"https://github.com/surfschool/wave"}',
      );
      setPackage('rhachet-roles-mute', '{}');
      setPackage('rhachet-roles-torn', '{"repo');
      return { gitroot };
    });

    when('[t0] the package says its repo, in either form', () => {
      then('it is that repo', () => {
        expect(getHome('tide')).toEqual({
          kind: 'package',
          from: 'surfschool/tide',
        });
        expect(getHome('wave')).toEqual({
          kind: 'package',
          from: 'surfschool/wave',
        });
      });
    });
    when('[t1] it says none, is torn, or is not installed', () => {
      then('it is known by its own name', () => {
        for (const name of ['mute', 'torn', 'gone'])
          expect(getHome(name)).toEqual({
            kind: 'package',
            from: `rhachet-roles-${name}`,
          });
      });
    });
  });
});
