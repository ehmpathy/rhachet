import { MalfunctionError } from 'helpful-errors';
import { genTempDir, getError, given, then, when } from 'test-fns';

import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getOneRolePackage } from './getOneRolePackage';
import { isRoleWantedHere } from './isRoleWantedHere';

const ref = { repo: 'surfschool', role: 'surfer' };

/**
 * .what = a repo with a role's dir, and its package in a given shape
 * .note = a null manifest is an installed package with no `rhachet.repo.yml`
 */
const genRepo = (input: {
  installed: null | { manifest: string | null };
  packageJson: string | null;
}): string => {
  const gitroot = genTempDir({ slug: 'is-role-wanted' });
  mkdirSync(join(gitroot, '.agent', 'repo=surfschool', 'role=surfer'), {
    recursive: true,
  });
  if (input.packageJson !== null)
    writeFileSync(join(gitroot, 'package.json'), input.packageJson);
  if (input.installed) {
    const root = join(gitroot, 'node_modules', 'rhachet-roles-surfschool');
    mkdirSync(root, { recursive: true });
    if (input.installed.manifest !== null)
      writeFileSync(join(root, 'rhachet.repo.yml'), input.installed.manifest);
  }
  return gitroot;
};

const MANIFEST_WITH = 'slug: surfschool\nroles:\n  - slug: surfer\n';
const MANIFEST_WITHOUT = 'slug: surfschool\nroles:\n  - slug: diver\n';
const PACKAGE_WITH = '{"devDependencies":{"rhachet-roles-surfschool":"1.0.0"}}';
const PACKAGE_WITHOUT = '{"devDependencies":{"rhachet":"1.0.0"}}';

const CASES: Array<{
  description: string;
  given: Parameters<typeof genRepo>[0];
  expect: boolean;
}> = [
  {
    description: 'installed, and its manifest names the role',
    given: {
      installed: { manifest: MANIFEST_WITH },
      packageJson: PACKAGE_WITH,
    },
    expect: true,
  },
  {
    description: 'installed and named, though package.json asks no more',
    given: {
      installed: { manifest: MANIFEST_WITH },
      packageJson: PACKAGE_WITHOUT,
    },
    expect: true,
  },
  {
    description: 'installed, and a new version dropped the role',
    given: {
      installed: { manifest: MANIFEST_WITHOUT },
      packageJson: PACKAGE_WITH,
    },
    expect: false,
  },
  {
    description: 'an install cut short, and package.json asks for it',
    given: { installed: null, packageJson: PACKAGE_WITH },
    expect: true,
  },
  {
    description: 'uninstalled, and package.json asks no more',
    given: { installed: null, packageJson: PACKAGE_WITHOUT },
    expect: false,
  },
  {
    description: 'installed, and its manifest will not parse',
    given: {
      installed: { manifest: 'roles: [ {' },
      packageJson: PACKAGE_WITH,
    },
    expect: true,
  },
  {
    description: 'installed, with no manifest at all',
    given: { installed: { manifest: null }, packageJson: PACKAGE_WITH },
    expect: true,
  },
  {
    description: 'uninstalled, and package.json will not parse',
    given: { installed: null, packageJson: '<<<<<<< HEAD' },
    expect: true,
  },
  {
    description: 'uninstalled, and there is no package.json',
    given: { installed: null, packageJson: null },
    expect: true,
  },
];

describe('isRoleWantedHere', () => {
  CASES.forEach((thisCase, index) =>
    given(`[case${index + 1}] ${thisCase.description}`, () => {
      const gitroot = genRepo(thisCase.given);

      when('[t0] the role is asked of', () => {
        then(`it is ${thisCase.expect ? 'wanted' : 'gone'}`, () => {
          expect(isRoleWantedHere({ ref, gitroot })).toEqual(thisCase.expect);
        });
      });
    }),
  );

  given(
    '[case10] no dir for the role here, though its package names it',
    () => {
      // the manifest names the diver, and only the surfer has a dir
      const gitroot = genRepo({
        installed: { manifest: MANIFEST_WITHOUT },
        packageJson: PACKAGE_WITH,
      });

      when('[t0] the diver is asked of', () => {
        then('it is gone', () => {
          const refDiver = { repo: 'surfschool', role: 'diver' };
          expect(isRoleWantedHere({ ref: refDiver, gitroot })).toEqual(false);
        });
      });
    },
  );

  given(
    '[case11] a role of this repo, which has no package to ask about',
    () => {
      const gitroot = genRepo({ installed: null, packageJson: null });

      when('[t0] it is asked of', () => {
        then('it is a code defect', async () => {
          const error = await getError(() =>
            isRoleWantedHere({ ref: { repo: '.this', role: 'any' }, gitroot }),
          );
          expect(error).toBeInstanceOf(MalfunctionError);
        });
      });
    },
  );
});

describe('getOneRolePackage', () => {
  given('[case1] a package that is installed', () => {
    const gitroot = genRepo({
      installed: { manifest: MANIFEST_WITH },
      packageJson: PACKAGE_WITHOUT,
    });

    when('[t0] its package is asked of', () => {
      then('it is its name, and its root here', () => {
        expect(getOneRolePackage({ ref, gitroot })).toEqual({
          name: 'rhachet-roles-surfschool',
          root: join(gitroot, 'node_modules', 'rhachet-roles-surfschool'),
        });
      });
    });
  });

  given('[case2] a package that is not installed', () => {
    const gitroot = genRepo({ installed: null, packageJson: PACKAGE_WITH });

    when('[t0] its package is asked of', () => {
      then('it is its name, and no root', () => {
        expect(getOneRolePackage({ ref, gitroot })).toEqual({
          name: 'rhachet-roles-surfschool',
          root: null,
        });
      });
    });
  });

  given('[case3] a link to a package, that leads nowhere', () => {
    const gitroot = genRepo({ installed: null, packageJson: PACKAGE_WITH });
    mkdirSync(join(gitroot, 'node_modules'));
    symlinkSync(
      join(gitroot, 'gone'),
      join(gitroot, 'node_modules', 'rhachet-roles-surfschool'),
    );

    when('[t0] its package is asked of', () => {
      then('it is its name, and no root', () => {
        expect(getOneRolePackage({ ref, gitroot })).toEqual({
          name: 'rhachet-roles-surfschool',
          root: null,
        });
      });
    });
  });

  given('[case4] a role of this repo', () => {
    const gitroot = genRepo({ installed: null, packageJson: null });

    when('[t0] its package is asked of', () => {
      then('it comes from no package', () => {
        expect(
          getOneRolePackage({ ref: { repo: '.this' }, gitroot }),
        ).toBeNull();
      });
    });
  });
});
