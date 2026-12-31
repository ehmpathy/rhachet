/**
 * .what = a count of tokens as a boot.yml writes it: `10_000`
 * .why = the file and the line that tells of it say one figure in one form
 */
export const asBudgetTokensText = (input: { tokens: number }): string =>
  input.tokens.toLocaleString('en-US').replace(/,/g, '_');
