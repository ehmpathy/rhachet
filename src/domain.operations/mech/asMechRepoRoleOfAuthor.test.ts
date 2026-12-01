import { then } from 'test-fns';

import { asMechRepoRoleOfAuthor } from './asMechRepoRoleOfAuthor';

describe('asMechRepoRoleOfAuthor', () => {
  const CASES: Array<{
    description: string;
    author: string;
    expect: { repoSlug: string; roleSlug: string } | null;
  }> = [
    {
      description: 'a repo and role author names both',
      author: 'repo=ehmpathy/role=mechanic',
      expect: { repoSlug: 'ehmpathy', roleSlug: 'mechanic' },
    },
    {
      description: 'an author with no role names none',
      author: 'repo=ehmpathy',
      expect: null,
    },
    {
      description: 'a slash in the repo slug names none',
      author: 'repo=a/b/role=mechanic',
      expect: null,
    },
    {
      description: 'a suffix after the role names none',
      author: 'repo=ehmpathy/role=mechanic/extra',
      expect: null,
    },
    {
      description: 'an empty author names none',
      author: '',
      expect: null,
    },
  ];
  CASES.forEach((thisCase) =>
    then(thisCase.description, () => {
      expect(asMechRepoRoleOfAuthor({ author: thisCase.author })).toEqual(
        thisCase.expect,
      );
    }),
  );
});
