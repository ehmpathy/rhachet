import { type IsoDuration, toMilliseconds } from 'iso-time';

/**
 * .what = an unknown value → the iso duration it is, in words; null where it is none
 * .why = what a person wrote in a file is read here once, and typed from then on
 *
 * .note = `iso-time` says that a text is no duration by a plain error with these words, so that one
 *   alone reads as null
 */
export const asIsoDurationOrNull = (input: {
  value: unknown;
}): IsoDuration | null => {
  if (typeof input.value !== 'string') return null;

  // a cast, since `iso-time` has none from plain text. it judges the text on the next line
  const words = input.value as IsoDuration;
  try {
    toMilliseconds(words);
    return words;
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    if (!error.message.startsWith('invalid iso duration')) throw error;
    return null;
  }
};
