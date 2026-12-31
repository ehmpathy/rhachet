/**
 * .what = a count and its noun, as a person reads them: `1 call`, `2 calls`
 */
export const asCountText = (input: { count: number; of: string }): string =>
  `${input.count} ${input.of}${input.count === 1 ? '' : 's'}`;
