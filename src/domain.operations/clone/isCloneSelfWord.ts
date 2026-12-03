import { isCloneSelfAddress } from './isCloneSelfAddress';
import { isCloneSelfGuess } from './isCloneSelfGuess';

/**
 * .what = whether a raw address is a self word: an address form of the caller's own
 *   clone, or a guess at one
 * .why = a slug must never be one; `enroll --as` refuses every self word before it parses,
 *   so a guess like `@me` meets the reserved-slug refusal, not a hint to `@self` that
 *   enroll would refuse next
 */
export const isCloneSelfWord = (input: { raw: string }): boolean =>
  isCloneSelfAddress(input) || isCloneSelfGuess(input);
