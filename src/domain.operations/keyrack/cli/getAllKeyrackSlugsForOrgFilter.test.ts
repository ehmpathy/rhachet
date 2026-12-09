import { given, then, when } from 'test-fns';

import { getAllKeyrackSlugsForOrgFilter } from './getAllKeyrackSlugsForOrgFilter';

const SLUGS = ['testorg.test.KEY_A', '@all.test.KEY_B', 'otherorg.test.KEY_C'];

const CASES = [
  {
    description: 'a real org keeps its own slugs, then the @all answers',
    org: 'testorg',
    expect: ['testorg.test.KEY_A', '@all.test.KEY_B'],
  },
  {
    description: '@all keeps the @all slugs alone',
    org: '@all',
    expect: ['@all.test.KEY_B'],
  },
  {
    description: 'an org with no slug keeps the @all answers',
    org: 'noorg',
    expect: ['@all.test.KEY_B'],
  },
];

describe('getAllKeyrackSlugsForOrgFilter', () => {
  given('[case1] a sweep of three slugs', () => {
    when('[t0] the sweep is filtered by an org', () => {
      CASES.forEach((thisCase) =>
        then(thisCase.description, () => {
          expect(
            getAllKeyrackSlugsForOrgFilter({ slugs: SLUGS, org: thisCase.org }),
          ).toEqual(thisCase.expect);
        }),
      );
    });
  });
});
