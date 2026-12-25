import { ConstraintError, getError, MalfunctionError } from 'helpful-errors';
import { given, then } from 'test-fns';

import type { CloneSayRecord } from '@src/domain.operations/clone/socket/asCloneSayRecord';
import { throwCloneSayFailure } from '@src/domain.operations/clone/socket/throwCloneSayFailure';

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

  // the seam: errors built by the real producer, so a change to the say record's shape
  //   turns this red rather than silently flip the restore
  given('[seam] errors thrown by throwCloneSayFailure itself', () => {
    const recordWithheld: CloneSayRecord = {
      delivered: false,
      verdict: 'withheld',
      reason: 'input-region-dirty',
      probe: 'capable',
      serial: 'srl-abc',
      slug: 'seat',
    };
    const asThrown = (input: {
      klass: 'constraint' | 'malfunction';
      record: CloneSayRecord;
    }): unknown =>
      getError(() => {
        throwCloneSayFailure({
          report: {
            channel: 'failure',
            klass: input.klass,
            message: 'the say failed',
            hint: 'the-fix',
          },
          record: input.record,
        });
      });

    then('a withheld record reads as proven non-delivery', () => {
      const error = asThrown({ klass: 'constraint', record: recordWithheld });
      expect(isCloneSayFailureUndelivered({ error })).toEqual(true);
    });
    then('a delivered record reads as not proven', () => {
      const error = asThrown({
        klass: 'malfunction',
        record: {
          ...recordWithheld,
          delivered: true,
          verdict: 'absent',
          reason: 'no-rise-observed',
        },
      });
      expect(isCloneSayFailureUndelivered({ error })).toEqual(false);
    });
  });
});
