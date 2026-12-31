import { asMechNodeOfSlice } from './asMechNodeOfSlice';

const TEST_CASES = [
  {
    description: 'a slice with no dash is a node of its own',
    given: { slice: 'rhachet.slice' },
    expect: { output: 'rhachet.slice' },
  },
  {
    description: 'each dash is one node deeper',
    given: { slice: 'rhachet-5c1f09aa-0a1b2c3d.slice' },
    expect: {
      output:
        'rhachet.slice/rhachet-5c1f09aa.slice/rhachet-5c1f09aa-0a1b2c3d.slice',
    },
  },
];

describe('asMechNodeOfSlice', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, () => {
      expect(asMechNodeOfSlice(thisCase.given)).toEqual(thisCase.expect.output);
    });
});
