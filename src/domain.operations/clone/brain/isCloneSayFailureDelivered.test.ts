import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { given, then } from 'test-fns';

import { isCloneSayFailureDelivered } from './isCloneSayFailureDelivered';

const TEST_CASES = [
  {
    description: 'a failure whose record says delivered: the swap landed',
    given: {
      error: new MalfunctionError('absent', {
        delivered: true,
        verdict: 'absent',
      }),
    },
    expect: { output: true },
  },
  {
    description: 'a withheld failure: the bytes never left',
    given: {
      error: new ConstraintError('withheld', {
        delivered: false,
        verdict: 'withheld',
      }),
    },
    expect: { output: false },
  },
  {
    description: 'a failure with no delivery fact reads false',
    given: { error: new MalfunctionError('socket fault', { code: 'EPIPE' }) },
    expect: { output: false },
  },
  {
    description: 'a plain error reads false',
    given: { error: new Error('say failed') },
    expect: { output: false },
  },
  {
    description: 'a non-object throw reads false',
    given: { error: 'say failed' },
    expect: { output: false },
  },
];

describe('isCloneSayFailureDelivered', () => {
  for (const thisCase of TEST_CASES)
    given(thisCase.description, () => {
      then('it reads the delivery fact', () => {
        expect(isCloneSayFailureDelivered(thisCase.given)).toEqual(
          thisCase.expect.output,
        );
      });
    });
});
