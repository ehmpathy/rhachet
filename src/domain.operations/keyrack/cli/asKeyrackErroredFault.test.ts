import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { given, then, when } from 'test-fns';

import { asKeyrackErroredFault } from './asKeyrackErroredFault';

const TEST_CASES = [
  {
    description: 'a ConstraintError',
    cause: new ConstraintError('sso login awaits approval'),
    expected: 'constraint',
  },
  {
    description: 'a MalfunctionError',
    cause: new MalfunctionError('aws sso login failed'),
    expected: 'malfunction',
  },
  {
    description: 'a bare Error',
    cause: new Error('network down'),
    expected: 'malfunction',
  },
  { description: 'an unclassed cause', cause: 'boom', expected: 'malfunction' },
] as const;

describe('asKeyrackErroredFault', () => {
  TEST_CASES.map((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the fault is named', () => {
        then(`reads as ${thisCase.expected}`, () => {
          expect(asKeyrackErroredFault({ cause: thisCase.cause })).toEqual(
            thisCase.expected,
          );
        });
      });
    }),
  );
});
