import { ConstraintError, MalfunctionError } from 'helpful-errors';

import { asSsoLoginRefusalLine } from './asSsoLoginRefusalLine';

const TEST_CASES = [
  {
    description: 'a caller-fixable refusal wears ✋ and its headline alone',
    given: {
      error: new ConstraintError('aws cli is too old for a device-code login', {
        hint: 'upgrade the aws cli',
      }),
    },
    expect: '✋ aws cli is too old for a device-code login',
  },
  {
    description: 'a system fault wears 💥',
    given: {
      error: new MalfunctionError(
        'the aws cli poller faulted after it spawned',
        {
          reason: 'kill EPERM',
        },
      ),
    },
    expect: '💥 the aws cli poller faulted after it spawned',
  },
  {
    description: 'a bare error is the system to fix',
    given: { error: new Error('spawn aws EMFILE') },
    expect: '💥 spawn aws EMFILE',
  },
];

describe('asSsoLoginRefusalLine', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(asSsoLoginRefusalLine(thisCase.given)).toEqual(thisCase.expect);
    }),
  );
});
