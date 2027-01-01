import { given, then, when } from 'test-fns';

import { asAwsSsoDevicePriorEndedLine } from './asAwsSsoDevicePriorEndedLine';

const TEST_CASES = [
  {
    cause: 'expired',
    expected:
      '   │  ├─ ✗ the prior code expired before this re-run; an approval of it is lost — a fresh one follows',
  },
  {
    cause: 'last-good-passed',
    expected:
      '   │  ├─ ✗ the prior code ends in under 2m, not yet approved; a fresh one follows, and an approval of the prior code from now on is lost',
  },
  {
    cause: 'declined',
    expected:
      '   │  ├─ ✗ the sponsor declined the prior code; a fresh one follows',
  },
  {
    cause: 'unregistered',
    expected:
      '   │  ├─ ✗ aws no longer knows the client of the prior code; a fresh one follows',
  },
] as const;

describe('asAwsSsoDevicePriorEndedLine', () => {
  TEST_CASES.forEach((thisCase) =>
    given(`[case] a prior code that ended as ${thisCase.cause}`, () => {
      when('[t0] the line is cast', () => {
        then('it says why a fresh code follows', () => {
          expect(
            asAwsSsoDevicePriorEndedLine({
              cause: thisCase.cause,
              indent: '   │  ',
            }),
          ).toEqual(thisCase.expected);
        });
      });
    }),
  );
});
