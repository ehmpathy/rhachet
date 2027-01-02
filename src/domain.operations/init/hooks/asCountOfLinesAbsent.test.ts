import { given, then, when } from 'test-fns';

import { asCountOfLinesAbsent } from './asCountOfLinesAbsent';

describe('asCountOfLinesAbsent', () => {
  const TEST_CASES = [
    {
      description: 'a null content has none of the lines',
      given: { lines: ['a', 'b', 'c'], content: null },
      expect: { output: 3 },
    },
    {
      description: 'a content with each line lacks none',
      given: { lines: ['a', 'b'], content: 'x\na\nb\n' },
      expect: { output: 0 },
    },
    {
      description: 'a content with some of the lines lacks the rest',
      given: { lines: ['a', 'b', 'c'], content: 'a\n' },
      expect: { output: 2 },
    },
    {
      description: 'a line counts by the whole line, never by a part of one',
      given: { lines: ['a'], content: 'ab\n' },
      expect: { output: 1 },
    },
  ];

  given('[case1] lines and a content', () => {
    TEST_CASES.forEach((thisCase) =>
      when(`[t0] ${thisCase.description}`, () => {
        then('the count is of the lines the content lacks', () => {
          expect(asCountOfLinesAbsent(thisCase.given)).toEqual(
            thisCase.expect.output,
          );
        });
      }),
    );
  });
});
