import { asFnv64Hex } from './asFnv64Hex';

/** the vectors its authors publish, isthe.com/chongo/tech/comp/fnv */
const TEST_CASES = [
  { description: 'no bytes', given: '', expect: 'cbf29ce484222325' },
  { description: 'one byte', given: 'a', expect: 'af63dc4c8601ec8c' },
  { description: 'a word', given: 'foobar', expect: '85944171f73967e8' },
];

describe('asFnv64Hex', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, () => {
      expect(asFnv64Hex({ text: thisCase.given })).toEqual(thisCase.expect);
    });
});
