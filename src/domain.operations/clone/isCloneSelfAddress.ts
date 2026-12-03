import { CLONE_SELF_WORDS } from './CLONE_SELF_WORDS';

/**
 * .what = whether a raw address is an address form of the clone the process runs in
 * .why = the parser casts it to the self ref; the list stays private to this owner and
 *   `isCloneSelfGuess`, so no reader casts a literal tuple to test a string
 */
export const isCloneSelfAddress = (input: { raw: string }): boolean =>
  CLONE_SELF_WORDS.addresses.some((word) => word === input.raw);
