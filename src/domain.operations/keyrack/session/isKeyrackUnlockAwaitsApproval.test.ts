import { ConstraintError, MalfunctionError } from 'helpful-errors';

import {
  isKeyrackUnlockAwaitsApproval,
  KEYRACK_UNLOCK_AWAITS_APPROVAL,
} from './isKeyrackUnlockAwaitsApproval';

const TEST_CASES = [
  {
    description: 'a refusal stamped with the approval code awaits approval',
    given: {
      cause: new ConstraintError('sso login awaits approval', {
        code: { slug: KEYRACK_UNLOCK_AWAITS_APPROVAL },
      }),
    },
    expect: true,
  },
  {
    description:
      'the same words with no code do not, since the code is the contract',
    given: { cause: new ConstraintError('sso login awaits approval') },
    expect: false,
  },
  {
    description: 'a lock for another cause does not',
    given: { cause: new ConstraintError('yubikey touch required') },
    expect: false,
  },
  {
    description: 'a system fault does not',
    given: { cause: new MalfunctionError('vault unreachable') },
    expect: false,
  },
  {
    description: 'no cause does not',
    given: { cause: undefined },
    expect: false,
  },
];

describe('isKeyrackUnlockAwaitsApproval', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(isKeyrackUnlockAwaitsApproval(thisCase.given)).toEqual(
        thisCase.expect,
      );
    }),
  );
});
