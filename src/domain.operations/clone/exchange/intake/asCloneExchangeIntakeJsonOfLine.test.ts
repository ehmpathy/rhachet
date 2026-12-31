import { asCloneExchangeIntakeJsonOfLine } from './asCloneExchangeIntakeJsonOfLine';

const TEST_CASES = [
  {
    description: 'an object line is read',
    given: { line: '{"a":1}' },
    expect: { value: { a: 1 } },
  },
  {
    description: 'a string line is read',
    given: { line: '"hi"' },
    expect: { value: 'hi' },
  },
  {
    description: 'a torn line is no value',
    given: { line: '{"a":' },
    expect: { value: null },
  },
  {
    description: 'a line that is no json is no value',
    given: { line: 'not json' },
    expect: { value: null },
  },
];

describe('asCloneExchangeIntakeJsonOfLine', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asCloneExchangeIntakeJsonOfLine(thisCase.given)).toEqual(
        thisCase.expect.value,
      );
    }),
  );
});
