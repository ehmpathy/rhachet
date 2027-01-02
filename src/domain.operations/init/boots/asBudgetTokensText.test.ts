import { asBudgetTokensText } from './asBudgetTokensText';

const CASES = [
  { tokens: 0, expect: '0' },
  { tokens: 999, expect: '999' },
  { tokens: 5000, expect: '5_000' },
  { tokens: 1234567, expect: '1_234_567' },
];

describe('asBudgetTokensText', () => {
  CASES.forEach(({ tokens, expect: expected }) =>
    it(`${tokens}`, () =>
      expect(asBudgetTokensText({ tokens })).toEqual(expected)),
  );
});
