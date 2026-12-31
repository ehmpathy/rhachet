import { CLONE_SELF_WORDS } from './CLONE_SELF_WORDS';

/**
 * .what = whether a raw address is a guess at the clone the process runs in, and no address
 * .why = the parser refuses it with a hint to `@self`; the list stays private to this owner
 *   and `isCloneSelfAddress`, so no reader casts a literal tuple to test a string
 */
export const isCloneSelfGuess = (input: { raw: string }): boolean =>
  CLONE_SELF_WORDS.refused.some((word) => word === input.raw);
