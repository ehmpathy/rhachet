/**
 * .what = the nearest-rank percentile of a list of numbers, or null for an empty list
 * .why = a ledger grade reads p50 and p95 of each line's runs; nearest rank returns a value a
 *   run actually spent, never an interpolation
 */
export const asPercentileOfNumbers = (input: {
  values: number[];
  percentile: number;
}): number | null => {
  if (!input.values.length) return null;
  const sorted = [...input.values].sort((a, b) => a - b);
  const rank = Math.ceil((input.percentile / 100) * sorted.length);
  return sorted[Math.min(Math.max(rank, 1), sorted.length) - 1] ?? null;
};
