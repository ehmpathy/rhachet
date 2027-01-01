import { asCloneOfReach } from './asCloneOfReach';

const TEST_CASES = [
  {
    description: "an event of one clone's is that clone's",
    given: { trigg: 'sock://clone.says', clone: 'kai' },
    expect: { output: 'kai' },
  },
  {
    description: "an event of the tree's is no one clone's",
    given: { trigg: 'sock://github.events', clone: null },
    expect: { output: null },
  },
  {
    description: "a hook is all clones', whichever fired it",
    given: { trigg: 'hook://brain.onStop', clone: 'kai' },
    expect: { output: null },
  },
];

describe('asCloneOfReach', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, () => {
      expect(asCloneOfReach(thisCase.given)).toEqual(thisCase.expect.output);
    });
});
