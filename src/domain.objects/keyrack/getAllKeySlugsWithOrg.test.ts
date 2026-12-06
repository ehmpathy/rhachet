import { given, then, when } from 'test-fns';

import { getAllKeySlugsWithOrg } from './getAllKeySlugsWithOrg';

const TEST_CASES = [
  {
    description: 'swaps the org of each slug, in order',
    given: {
      slugs: [
        'ahbode.test.OPENROUTER_API_KEY',
        'ahbode.all.OPENROUTER_API_KEY',
      ],
      org: '@all',
    },
    expect: {
      output: ['@all.test.OPENROUTER_API_KEY', '@all.all.OPENROUTER_API_KEY'],
    },
  },
  {
    description: 'drops a malformed slug, keeps the rest',
    given: { slugs: ['test.KEY', 'ahbode.test.KEY'], org: '@all' },
    expect: { output: ['@all.test.KEY'] },
  },
  {
    description: 'returns an empty list for an empty list',
    given: { slugs: [], org: '@all' },
    expect: { output: [] },
  },
];

describe('getAllKeySlugsWithOrg', () => {
  given('[case1] a set of slug lists', () => {
    when('[t0] the org is swapped on each', () => {
      TEST_CASES.map((thisCase) =>
        then(thisCase.description, () => {
          expect(getAllKeySlugsWithOrg(thisCase.given)).toEqual(
            thisCase.expect.output,
          );
        }),
      );
    });
  });
});
