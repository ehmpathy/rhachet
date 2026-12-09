/**
 * .what = values as json lines: one json value per line, each line ended by a newline
 * .why = the consumer's stdin, a day file append, and the say ledger all speak this one shape, so it is
 *   spelled once
 */
export const asCloneExchangeIntakeJsonl = (input: {
  values: unknown[];
}): string =>
  input.values.flatMap((value) => [`${JSON.stringify(value)}\n`]).join('');
