/**
 * .what = the words that name the clone a process runs in: the address forms, and the
 *   self words a caller may guess that are no address
 * .why = the parser casts each address to the self ref and refuses each guess with a
 *   hint to `@self`; enroll refuses all of them as a slug. one list keeps the two
 *   readers from drift, so no verb accepts a self word another refuses
 */
export const CLONE_SELF_WORDS = {
  /** the address forms: `@self` is the relative address, the rest its clone-grain forms */
  addresses: ['@self', '@:self', 'clone://self'],

  /** the guesses that are no address; each is refused with a hint to `@self` */
  refused: ['@me', 'self'],
} as const;
