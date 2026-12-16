import { isBrainHookAuthorOfRole } from './isBrainHookAuthorOfRole';

const TEST_CASES = [
  { author: 'repo=ehmpathy/role=mechanic', expected: true },
  { author: 'repo=.this/role=any', expected: true },
  { author: 'rhachet/hooks.dispatch', expected: false },
  { author: 'human', expected: false },
  { author: 'role=mechanic', expected: false },
  { author: 'repo=ehmpathy', expected: false },
  { author: '', expected: false },
];

describe('isBrainHookAuthorOfRole', () => {
  TEST_CASES.map((thisCase) =>
    test(`'${thisCase.author}' → ${thisCase.expected}`, () => {
      expect(isBrainHookAuthorOfRole({ author: thisCase.author })).toEqual(
        thisCase.expected,
      );
    }),
  );
});
