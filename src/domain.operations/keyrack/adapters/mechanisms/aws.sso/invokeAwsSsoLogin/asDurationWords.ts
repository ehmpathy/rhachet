import { asDurationInWords, sumDurations } from 'iso-time';

/**
 * .what = render a duration in the short words a tree line wants (e.g. `10m`, `2m 5s`)
 * .why = the op counts in ms, as the repo's `timeoutMs` options do; iso-time owns the words,
 *        and `sumDurations` normalizes raw seconds into minutes first
 */
export const asDurationWords = (input: { ms: number }): string =>
  asDurationInWords(sumDurations({ seconds: Math.round(input.ms / 1000) }));
