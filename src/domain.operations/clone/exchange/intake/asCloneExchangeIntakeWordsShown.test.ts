import { given, then, when } from 'test-fns';

import { asCloneExchangeIntakeWordsShown } from './asCloneExchangeIntakeWordsShown';

const TEST_CASES = [
  {
    description: 'a short single line is quoted whole',
    given: { text: 'ship it once ci is green' },
    expect: { output: '"ship it once ci is green"' },
  },
  {
    description: 'space at either edge is trimmed',
    given: { text: '  ship it  ' },
    expect: { output: '"ship it"' },
  },
  {
    description: 'a line past 60 chars is cut and marked',
    given: { text: 'x'.repeat(61) },
    expect: { output: `"${'x'.repeat(60)}…"` },
  },
  {
    description: 'a line of exactly 60 chars is not marked',
    given: { text: 'y'.repeat(60) },
    expect: { output: `"${'y'.repeat(60)}"` },
  },
  {
    description: 'a multi-line text shows its first line, marked',
    given: { text: 'first line\nsecond line' },
    expect: { output: '"first line…"' },
  },
];

describe('asCloneExchangeIntakeWordsShown', () => {
  TEST_CASES.forEach((thisCase) =>
    given(thisCase.description, () => {
      when('the words are shown', () => {
        then('they read as the case expects', () => {
          expect(asCloneExchangeIntakeWordsShown(thisCase.given)).toEqual(
            thisCase.expect.output,
          );
        });
      });
    }),
  );
});
