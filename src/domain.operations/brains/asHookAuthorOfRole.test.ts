import { asHookAuthorOfRole } from './asHookAuthorOfRole';

const TEST_CASES = [
  {
    description: 'a role of a package',
    given: { repo: 'ehmpathy', role: 'mechanic' },
    expect: { output: 'repo=ehmpathy/role=mechanic' },
  },
  {
    description: "a role of the repo's own",
    given: { repo: '.this', role: 'any' },
    expect: { output: 'repo=.this/role=any' },
  },
];

describe('asHookAuthorOfRole', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, () => {
      expect(asHookAuthorOfRole(thisCase.given)).toEqual(
        thisCase.expect.output,
      );
    });
});
