import { ConstraintError } from 'helpful-errors';
import { getError } from 'test-fns';

import { asCloneBrainChoice } from './asCloneBrainChoice';

const TEST_CASES_ADMITTED = [
  { description: 'a model alias', raw: 'haiku', expect: 'haiku' },
  {
    description: 'a model id with a bracket suffix',
    raw: 'claude-opus-5-5[1m]',
    expect: 'claude-opus-5-5[1m]',
  },
  {
    description: 'a model id with spaces around it',
    raw: '  opus  ',
    expect: 'opus',
  },
];

const TEST_CASES_REFUSED = [
  { description: 'an empty choice, which would open the picker', raw: '' },
  { description: 'a blank choice', raw: '   ' },
  { description: 'two words', raw: 'opus sonnet' },
  {
    description: 'a second line, which would reach the pty',
    raw: 'opus\nhello',
  },
];

describe('asCloneBrainChoice', () => {
  TEST_CASES_ADMITTED.map((thisCase) =>
    test(`admits ${thisCase.description}`, () => {
      expect(asCloneBrainChoice({ raw: thisCase.raw })).toEqual(
        thisCase.expect,
      );
    }),
  );

  TEST_CASES_REFUSED.map((thisCase) =>
    test(`refuses ${thisCase.description}`, async () => {
      const error = await getError(async () =>
        asCloneBrainChoice({ raw: thisCase.raw }),
      );
      expect(error).toBeInstanceOf(ConstraintError);
      expect(error.message).toContain('one token');
    }),
  );
});
