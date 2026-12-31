import { UnexpectedCodePathError } from 'helpful-errors';
import { genTempDir, getError } from 'test-fns';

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

const TEST_CASES: Array<{
  description: string;
  given: Parameters<typeof genRepo>[0];
  expect: boolean;
}> = [
  {
    description: 'installed, and its manifest names the role: wanted',
    given: {
      installed: { manifest: MANIFEST_WITH },
      packageJson: PACKAGE_WITH,
    },
    expect: true,
  },
  {
    description:
      'installed and named, though package.json asks no more: wanted',
    given: {
      installed: { manifest: MANIFEST_WITH },
      packageJson: PACKAGE_WITHOUT,
    },
    expect: true,
  },
  {
    description: 'installed, and a new version dropped the role: gone',
    given: {
      installed: { manifest: MANIFEST_WITHOUT },
      packageJson: PACKAGE_WITH,
    },
    expect: false,
  },
  {
    description: 'an install cut short, package.json asks for it: wanted',
    given: { installed: null, packageJson: PACKAGE_WITH },
    expect: true,
  },
  {
    description: 'uninstalled, and package.json asks no more: gone',
    given: { installed: null, packageJson: PACKAGE_WITHOUT },
    expect: false,
  },
  {
    description: 'installed, and its manifest will not parse: wanted',
    given: {
      installed: { manifest: 'roles: [ {' },
      packageJson: PACKAGE_WITH,
    },
    expect: true,
  },
  {
    description: 'installed, with no manifest at all: wanted',
    given: { installed: { manifest: null }, packageJson: PACKAGE_WITH },
    expect: true,
  },
  {
    description: 'uninstalled, and package.json will not parse: wanted',
    given: { installed: null, packageJson: '<<<<<<< HEAD' },
    expect: true,
  },
  {
    description: 'uninstalled, and there is no package.json: wanted',
    given: { installed: null, packageJson: null },
    expect: true,
  },
];

describe('isRoleWantedHere', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const gitroot = genRepo(thisCase.given);
      expect(isRoleWantedHere({ ref, gitroot })).toEqual(thisCase.expect);
    }),
  );

  test('no dir for the role here, though its package names it: gone', () => {
    const gitroot = genRepo({
      installed: { manifest: MANIFEST_WITHOUT },
      packageJson: PACKAGE_WITH,
    });
    // the manifest names the diver, and only the surfer has a dir
    const refDiver = { repo: 'surfschool', role: 'diver' };
    expect(isRoleWantedHere({ ref: refDiver, gitroot })).toEqual(false);
  });

  test('a role of this repo has no package to ask about: a code defect', async () => {
    const gitroot = genRepo({ installed: null, packageJson: null });
    const error = await getError(() =>
      isRoleWantedHere({ ref: { repo: '.this', role: 'any' }, gitroot }),
    );
    expect(error).toBeInstanceOf(UnexpectedCodePathError);
  });
});

describe('getOneRolePackage', () => {
  test('installed: its name, and its root here', () => {
    const gitroot = genRepo({
      installed: { manifest: MANIFEST_WITH },
      packageJson: PACKAGE_WITHOUT,
    });
    expect(getOneRolePackage({ ref, gitroot })).toEqual({
      name: 'rhachet-roles-surfschool',
      root: join(gitroot, 'node_modules', 'rhachet-roles-surfschool'),
    });
  });

  test('not installed, or a link that leads nowhere: its name, and no root', () => {
    const gitroot = genRepo({ installed: null, packageJson: PACKAGE_WITH });
    const expected = { name: 'rhachet-roles-surfschool', root: null };
    expect(getOneRolePackage({ ref, gitroot })).toEqual(expected);

    mkdirSync(join(gitroot, 'node_modules'));
    symlinkSync(
      join(gitroot, 'gone'),
      join(gitroot, 'node_modules', 'rhachet-roles-surfschool'),
    );
    expect(getOneRolePackage({ ref, gitroot })).toEqual(expected);
  });

  test('a role of this repo comes from no package', () => {
    const gitroot = genRepo({ installed: null, packageJson: null });
    expect(getOneRolePackage({ ref: { repo: '.this' }, gitroot })).toBeNull();
  });
});
