import { asRoleTokenOfHookAuthor } from './asRoleTokenOfHookAuthor';

const TEST_CASES = [
  {
    description: 'an author with a repo and a role is pinned',
    given: { author: 'repo=bhrain/role=achiever' },
    expect: { output: 'bhrain/achiever' },
  },
  {
    description: 'an author with a role and no repo cannot be pinned',
    given: { author: 'role=achiever' },
    expect: { output: null },
  },
  {
    description: 'an author with a repo and no role cannot be pinned',
    given: { author: 'repo=bhrain' },
    expect: { output: null },
  },
];

describe('asRoleTokenOfHookAuthor', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asRoleTokenOfHookAuthor(thisCase.given)).toEqual(
        thisCase.expect.output,
      );
    }),
  );
});
