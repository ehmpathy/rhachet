import { given, then, when } from 'test-fns';

import { asAwsSsoLoginRawLinesFresh } from './asAwsSsoLoginRawLinesFresh';

const TEST_CASES = [
  {
    description: 'a half line, no flush: naught yet',
    given: { output: 'Go to your por', printedLength: 0, flush: false },
    expected: { lines: [], printedLength: 0 },
  },
  {
    description: 'a half line, flush: the tail prints',
    given: { output: 'Go to your por', printedLength: 0, flush: true },
    expected: { lines: ['Go to your por'], printedLength: 14 },
  },
  {
    description: 'one whole line and a half: only the whole one',
    given: { output: 'line one\nline tw', printedLength: 0, flush: false },
    expected: { lines: ['line one'], printedLength: 9 },
  },
  {
    description: 'past what was printed: only the fresh lines',
    given: { output: 'line one\nline two\n', printedLength: 9, flush: false },
    expected: { lines: ['line two'], printedLength: 18 },
  },
  {
    description: 'blank lines drop, the length still advances past them',
    given: { output: '\n\nline one\n\n', printedLength: 0, flush: false },
    expected: { lines: ['line one'], printedLength: 12 },
  },
  {
    description: 'all printed: naught',
    given: { output: 'line one\n', printedLength: 9, flush: true },
    expected: { lines: [], printedLength: 9 },
  },
] as const;

describe('asAwsSsoLoginRawLinesFresh', () => {
  TEST_CASES.map((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the fresh lines are cast', () => {
        then('they match', () => {
          expect(asAwsSsoLoginRawLinesFresh(thisCase.given)).toEqual(
            thisCase.expected,
          );
        });
      });
    }),
  );
});
