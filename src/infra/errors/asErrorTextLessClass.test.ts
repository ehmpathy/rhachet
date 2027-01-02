import { ConstraintError, MalfunctionError } from 'helpful-errors';

import { asErrorTextLessClass } from './asErrorTextLessClass';

const TEST_CASES = [
  {
    description: 'the class that the header has is left out',
    given: {
      text: new ConstraintError('the board is taken').message,
      headed: ConstraintError,
    },
    expect: 'the board is taken',
  },
  {
    description: 'another class is kept, since the header does not say it',
    given: {
      text: new MalfunctionError('the tide api is down').message,
      headed: ConstraintError,
    },
    expect: '💥 MalfunctionError: the tide api is down',
  },
  {
    description: 'words with no class are told whole',
    given: {
      text: "ENOENT: no such file, open 'tides.yml'",
      headed: MalfunctionError,
    },
    expect: "ENOENT: no such file, open 'tides.yml'",
  },
];

describe('asErrorTextLessClass', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asErrorTextLessClass(thisCase.given)).toEqual(thisCase.expect);
    }),
  );
});
