import { then } from 'test-fns';

import { asMechLedgerKey } from './asMechLedgerKey';

const TEST_CASES = [
  {
    description: '`repo=` and `role=` drop, and the author reads as dots',
    author: 'repo=ehmpathy/role=mechanic',
    lineName: 'check-permissions',
    expect: 'ehmpathy.mechanic.check-permissions',
  },
  {
    description: 'a mod author keeps its dot repo',
    author: 'repo=.mods/role=mechanic',
    lineName: 'guard',
    expect: '.mods.mechanic.guard',
  },
  {
    description:
      'a char outside the safe set reads as `_`, as the dispatcher writes it',
    author: 'repo=ehmpathy/role=mechanic',
    lineName: 'guard "fast" #1',
    expect: 'ehmpathy.mechanic.guard__fast___1',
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
