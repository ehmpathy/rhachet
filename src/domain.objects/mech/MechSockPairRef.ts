/**
 * .what = one trigg of a sock, and one recipient of its events
 * .why = such a pair's events run one invocation at a time, so its lock and each file about it go by this
 */
export interface MechSockPairRef {
  trigg8: string;

  /** a clone, by its whole serial; null for the tree */
  clone: string | null;
}
