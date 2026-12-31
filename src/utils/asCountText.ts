import { asCountPhrase } from './asCountPhrase';

/**
 * .what = a count and its noun, as a person reads them: `1 call`, `2 calls`
 * .why = most nouns take an `s`, so a caller names the one form. `asCountPhrase` is for the rest
 */
export const asCountText = (input: { count: number; of: string }): string =>
  asCountPhrase({ count: input.count, one: input.of, many: `${input.of}s` });
