/**
 * .what = the address of one clone by its whole serial, `@:<serial>`
 * .why = a program that keeps an address, and a clone that is gone, each need the whole one: a short serial is
 *   found among the clones that are here alone
 *
 * .note = the peer of `asCloneAddressHuman`, which a human reads for any clone that can be found
 */
export const asCloneAddressWhole = (input: { serial: string }): string =>
  `@:${input.serial}`;
