import { then } from 'test-fns';

import { asMechLedgerKey } from './asMechLedgerKey';

const TEST_CASES = [
  {
    description: 'the author slash reads as a dot',
    author: 'repo=ehmpathy/role=mechanic',
    lineName: 'check-permissions',
    expect: 'repo=ehmpathy.role=mechanic.check-permissions',
  },
  {
    description:
      'a char outside the safe set reads as `_`, as the dispatcher writes it',
    author: 'repo=ehmpathy/role=mechanic',
    lineName: 'guard "fast" #1',
    expect: 'repo=ehmpathy.role=mechanic.guard__fast___1',
  },
];

describe('asMechLedgerKey', () => {
  TEST_CASES.forEach((thisCase) =>
    then(thisCase.description, () => {
      expect(
        asMechLedgerKey({
          author: thisCase.author,
          lineName: thisCase.lineName,
        }),
      ).toEqual(thisCase.expect);
    }),
  );
});
