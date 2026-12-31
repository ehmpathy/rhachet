import { genTempDir, given, then, when } from 'test-fns';

import {
  genSampleRegistryOfPackage,
  genSampleRoleOfPackage,
} from '@src/.test/assets/genSampleRoleOfPackage';

import { findRolesWithBootFaults } from './findRolesWithBootFaults';

const BRIEF = { 'briefs/tide.md': '# tide\n' };

const CASES_SOUND: { description: string; files: Record<string, string> }[] = [
  {
    description: 'a brief, and a boot.yml with a budget',
    files: { ...BRIEF, 'boot.yml': 'budget:\n  tokens: 5000\nbriefs: {}\n' },
  },
  {
    description: 'the very lines that a fault tells one to write',
    files: {
      ...BRIEF,
      'boot.yml': "budget: { tokens: 5000 }\nbriefs: { say: ['**/*.md'] }\n",
    },
  },
  { description: 'neither a brief nor a skill', files: {} },
];

const CASES_FAULT: {
  description: string;
  files: Record<string, string>;
  what: string;
}[] = [
  {
    description: 'a brief, and no boot.yml',
    files: BRIEF,
    what: 'the role has none',
  },
  {
    description: 'a skill alone, and no boot.yml',
    files: { 'skills/tide.sh': '#!/usr/bin/env bash\n' },
    what: 'the role has none',
  },
  {
    description: 'a boot.yml with no budget',
    files: { ...BRIEF, 'boot.yml': 'always:\n  briefs:\n    say: []\n' },
    what: 'it has no token budget',
  },
  {
    description: 'a boot.yml that is empty',
    files: { ...BRIEF, 'boot.yml': '' },
    what: 'it has no token budget',
  },
  {
    description: 'a boot.yml that will not parse',
    files: { ...BRIEF, 'boot.yml': 'budget: [\n' },
    what: "it can't be read, since",
  },
];

/**
 * .what = the faults of a package whose one role has these files
 */
const findIn = (input: { files: Record<string, string> }) => {
  const dir = genTempDir({ slug: 'boot-faults' });
  const role = genSampleRoleOfPackage({
    dir,
    slug: 'surfer',
    files: input.files,
    role: {},
  });
  return findRolesWithBootFaults({
    registry: genSampleRegistryOfPackage({ dir, roles: [role] }),
  });
};

describe('findRolesWithBootFaults (integration)', () => {
  given('[case1] a role that is sound', () => {
    CASES_SOUND.forEach(({ description, files }, index) =>
      when(`[t${index}] ${description}`, () => {
        then('it has no fault', () => {
          expect(findIn({ files })).toEqual([]);
        });
      }),
    );
  });

  given('[case2] a role whose boot no one capped', () => {
    CASES_FAULT.forEach(({ description, files, what }, index) =>
      when(`[t${index}] ${description}`, () => {
        then(`it is named, by '${what}'`, () => {
          const [found, ...others] = findIn({ files });
          expect(others).toEqual([]);
          expect(found?.role).toEqual('surfer');
          expect(found?.place).toEqual('boot.yml');
          expect(found?.what).toContain(what);
        });
      }),
    );
  });

  given('[case3] a build that names a boot.yml which is not there', () => {
    when('[t0] the role has a brief', () => {
      then('it is told that no such file is there', () => {
        const dir = genTempDir({ slug: 'boot-faults-gone' });
        const role = genSampleRoleOfPackage({
          dir,
          slug: 'surfer',
          files: BRIEF,
          role: { boot: { uri: `${dir}/roles/surfer/boot.yml` } },
        });
        const [found] = findRolesWithBootFaults({
          registry: genSampleRegistryOfPackage({ dir, roles: [role] }),
        });
        expect(found?.what).toContain('no such file is there');
      });
    });
  });
});
