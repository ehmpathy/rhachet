import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { given, then } from 'test-fns';

import { isCloneSayFailureUndelivered } from './isCloneSayFailureUndelivered';

const TEST_CASES = [
  {
    description: 'a withheld failure: the bytes never left',
    given: {
      error: new ConstraintError('withheld', {
        delivered: false,
        verdict: 'withheld',
      }),
    },
    expect: { output: true },
  },
  {
    description:
      'a failure whose record says delivered: the swap may have landed',
    given: {
      error: new MalfunctionError('absent', {
        delivered: true,
        verdict: 'absent',
      }),
    },
    expect: { output: false },
  },
  {
    description: 'a reach fault with no delivery fact: unknown, so not proven',
    given: {
      error: new MalfunctionError('the say wedged', { code: 'EWEDGE' }),
    },
    expect: { output: false },
  },
  {
    description: 'a plain error: unknown, so not proven',
    given: { error: new Error('say failed') },
    expect: { output: false },
  },
  {
    description: 'a non-object throw: unknown, so not proven',
    given: { error: 'say failed' },
    expect: { output: false },
  },
];

describe('isCloneSayFailureUndelivered', () => {
  for (const thisCase of TEST_CASES)
    given(thisCase.description, () => {
      then('it reads only a proven non-delivery as true', () => {
        expect(isCloneSayFailureUndelivered(thisCase.given)).toEqual(
          thisCase.expect.output,
        );
      });
    });
});
