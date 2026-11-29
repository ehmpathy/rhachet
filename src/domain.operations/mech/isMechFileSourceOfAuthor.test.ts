import { then } from 'test-fns';

import { genSampleMechFileOfRole } from '@src/.test/assets/genSampleMechFileOfRole';

import { isMechFileSourceOfAuthor } from './isMechFileSourceOfAuthor';

const TEST_CASES: Array<{
  description: string;
  repoSlug: string;
  roleSlug: string;
  author: string;
  expect: boolean;
}> = [
  {
    description: 'the role own file is a source of its rules',
    repoSlug: 'ehmpathy',
    roleSlug: 'mechanic',
    author: 'repo=ehmpathy/role=mechanic',
    expect: true,
  },
  {
    description: 'a mod of the role slug is a source, whichever repo',
    repoSlug: '.mods',
    roleSlug: 'mechanic',
    author: 'repo=ehmpathy/role=mechanic',
    expect: true,
  },
  {
    description: 'a mod is a source for a role of another repo too',
    repoSlug: '.mods',
    roleSlug: 'mechanic',
    author: 'repo=bhrain/role=mechanic',
    expect: true,
  },
  {
    description: 'a mod of another role is no source',
    repoSlug: '.mods',
    roleSlug: 'driver',
    author: 'repo=ehmpathy/role=mechanic',
    expect: false,
  },
  {
    description: 'a file of the same role in another repo is no source',
    repoSlug: 'bhrain',
    roleSlug: 'mechanic',
    author: 'repo=ehmpathy/role=mechanic',
    expect: false,
  },
  {
    description: 'a file of another role in the same repo is no source',
    repoSlug: 'ehmpathy',
    roleSlug: 'driver',
    author: 'repo=ehmpathy/role=mechanic',
    expect: false,
  },
  {
    description:
      'a role slug that is only a suffix of the author role is no source',
    repoSlug: 'ehmpathy',
    roleSlug: 'chanic',
    author: 'repo=ehmpathy/role=mechanic',
    expect: false,
  },
  {
    description: 'an empty author is no source',
    repoSlug: 'ehmpathy',
    roleSlug: 'mechanic',
    author: '',
    expect: false,
  },
  {
    description: 'an author with no repo part is no source of a package file',
    repoSlug: 'ehmpathy',
    roleSlug: 'mechanic',
    author: '/role=mechanic',
    expect: false,
  },
];

describe('isMechFileSourceOfAuthor', () => {
  TEST_CASES.forEach((thisCase) =>
    then(thisCase.description, () => {
      const mechFile = genSampleMechFileOfRole({
        repoSlug: thisCase.repoSlug,
        roleSlug: thisCase.roleSlug,
        lines: [],
      });
      expect(
        isMechFileSourceOfAuthor({ mechFile, author: thisCase.author }),
      ).toEqual(thisCase.expect);
    }),
  );
});
