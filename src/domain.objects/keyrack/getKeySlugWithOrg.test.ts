import { given, then, when } from 'test-fns';

import { getKeySlugWithOrg } from './getKeySlugWithOrg';

const TEST_CASES = [
  {
    description: 'swaps the org of a full slug',
    given: { slug: 'ahbode.test.OPENROUTER_API_KEY', org: '@all' },
    expect: { output: '@all.test.OPENROUTER_API_KEY' },
  },
  {
    description: 'keeps the env when it is all',
    given: { slug: 'ahbode.all.OPENROUTER_API_KEY', org: '@all' },
    expect: { output: '@all.all.OPENROUTER_API_KEY' },
  },
  {
    description: 'keeps a dotted key name whole',
    given: { slug: 'ahbode.test.AWS.PROFILE.NAME', org: '@all' },
    expect: { output: '@all.test.AWS.PROFILE.NAME' },
  },
  {
    description: 'returns null for a slug with fewer than 3 segments',
    given: { slug: 'test.KEY', org: '@all' },
    expect: { output: null },
  },
];

describe('getKeySlugWithOrg', () => {
  given('[case1] a set of slugs', () => {
    when('[t0] the org is swapped', () => {
      TEST_CASES.map((thisCase) =>
        then(thisCase.description, () => {
          expect(getKeySlugWithOrg(thisCase.given)).toEqual(
            thisCase.expect.output,
          );
        }),
      );
    });
  });
});
