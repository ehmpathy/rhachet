import { ConstraintError, MalfunctionError } from 'helpful-errors';

import { asErrorHeadlineLessGlyph } from './asErrorHeadlineLessGlyph';

const TEST_CASES = [
  {
    description: 'a constraint has its class, and no glyph',
    given: { error: new ConstraintError('the board is taken', { board: 7 }) },
    expect: 'ConstraintError: the board is taken',
  },
  {
    description: 'so has a malfunction',
    given: { error: new MalfunctionError('the tide api is down') },
    expect: 'MalfunctionError: the tide api is down',
  },
  {
    description:
      'an error of the disk has no class in its words, and is told whole',
    given: {
      error: Object.assign(new TypeError(), {
        message: "ENOENT: no such file, open 'tides.yml'",
      }),
    },
    expect: "ENOENT: no such file, open 'tides.yml'",
  },
  {
    description: 'the first line alone is told',
    given: { error: new ConstraintError('two boards\nand a wave') },
    expect: 'ConstraintError: two boards',
  },
];

describe('asErrorHeadlineLessGlyph', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asErrorHeadlineLessGlyph(thisCase.given)).toEqual(thisCase.expect);
    }),
  );
});
