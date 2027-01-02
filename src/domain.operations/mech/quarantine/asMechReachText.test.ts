import { asMechReachText } from './asMechReachText';

const TEST_CASES = [
  {
    description: 'on every trigg, across the grove',
    given: { trigg: null, tree: null, clone: null },
    expect: { output: 'on every trigg · across the grove' },
  },
  {
    description: 'on one trigg, in one worktree',
    given: { trigg: 'hook://brain.onStop', tree: '/beach', clone: null },
    expect: { output: 'on hook://brain.onStop · in /beach' },
  },
  {
    description: 'for one clone, by its short serial',
    given: {
      trigg: null,
      tree: '/beach',
      clone: '5c1f09aa-0000-4000-8000-000000000000',
    },
    expect: {
      output: 'on every trigg · in /beach · for @:5c1f09aa alone',
    },
  },
];

describe('asMechReachText', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, () => {
      expect(asMechReachText({ reach: thisCase.given })).toEqual(
        thisCase.expect.output,
      );
    });
});
