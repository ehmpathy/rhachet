import { given, then, when } from 'test-fns';

import { asAwsSsoDevicePriorEndedLine } from './asAwsSsoDevicePriorEndedLine';

// the widest indent the line renders at, and the width of the narrowest terminal it must fit
const INDENT = '   │  ';
const TERMINAL_COLUMNS = 80;

const TEST_CASES = [
  {
    cause: 'expired',
    expected: [
      '   │  ├─ ✗ the prior code expired',
      '   │  │  └─ an approval of it is lost; a fresh one follows',
    ],
  },
  {
    cause: 'last-good-passed',
    expected: [
      '   │  ├─ ✗ the prior code ends in under 2m, not yet approved',
      '   │  │  └─ a fresh one follows; an approval of it from now on is lost',
    ],
  },
  {
    cause: 'declined',
    expected: [
      '   │  ├─ ✗ the sponsor declined the prior code',
      '   │  │  └─ a fresh one follows',
    ],
  },
  {
    cause: 'unregistered',
    expected: [
      '   │  ├─ ✗ aws no longer knows the client of the prior code',
      '   │  │  └─ a fresh one follows',
    ],
  },
  {
    cause: 'forgotten',
    expected: [
      '   │  ├─ ✗ aws no longer knows the prior code',
      '   │  │  └─ an approval of it is lost; a fresh one follows',
    ],
  },
] as const;

describe('asAwsSsoDevicePriorEndedLine', () => {
  TEST_CASES.forEach((thisCase) =>
    given(`[case] a prior code that ended as ${thisCase.cause}`, () => {
      when('[t0] the lines are cast', () => {
        const lines = asAwsSsoDevicePriorEndedLine({
          cause: thisCase.cause,
          indent: INDENT,
        }).split('\n');

        then('they say why a fresh code follows', () => {
          expect(lines).toEqual(thisCase.expected);
        });

        then('no line overflows a terminal', () => {
          lines.forEach((line) =>
            expect(line.length).toBeLessThanOrEqual(TERMINAL_COLUMNS),
          );
        });
      });
    }),
  );
});
