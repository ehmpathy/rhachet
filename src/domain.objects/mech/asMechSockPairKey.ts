import type { MechSockPairRef } from './MechSockPairRef';

/**
 * .what = a pair → the one text that names it
 * .why = its lock and its files are each found by this, so whoever looks for one finds the same pair's
 *
 * .note = it is hashed wherever it is to be a file's name
 */
export const asMechSockPairKey = (ref: MechSockPairRef): string =>
  `${ref.trigg8} ${ref.clone ?? 'tree'}`;
