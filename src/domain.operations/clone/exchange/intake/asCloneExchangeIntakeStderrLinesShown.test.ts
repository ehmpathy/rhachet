import { asCloneExchangeIntakeStderrLinesShown } from './asCloneExchangeIntakeStderrLinesShown';

const TEST_CASES = [
  {
    description: 'an empty stderr shows no line',
    given: { stderr: '' },
    expect: { lines: [] as string[] },
  },
  {
    description: 'blank lines are dropped',
    given: { stderr: 'a\n\n  \nb\n' },
    expect: { lines: ['a', 'b'] },
  },
  {
    description: 'fewer than five lines are all shown',
    given: { stderr: 'a\nb\nc' },
    expect: { lines: ['a', 'b', 'c'] },
  },
  {
    description: 'more than five lines show only the last five',
    given: { stderr: '1\n2\n3\n4\n5\n6\n7' },
    expect: { lines: ['3', '4', '5', '6', '7'] },
  },
];

describe('asCloneExchangeIntakeStderrLinesShown', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asCloneExchangeIntakeStderrLinesShown(thisCase.given)).toEqual(
        thisCase.expect.lines,
      );
    }),
  );
});
