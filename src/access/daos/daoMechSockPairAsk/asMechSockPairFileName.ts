import { asFnv64Hex } from '@src/infra/hash/asFnv64Hex';

/**
 * .what = a trigg of a sock, and whom its events are for
 */
export interface MechSockPairRef {
  trigg8: string;

  /** a clone by its whole serial; null for the tree */
  clone: string | null;
}

/**
 * .what = such a pair → the name of its file, in any dir that has one per pair
 * .why = each dao of a pair finds it by the same name
 */
export const asMechSockPairFileName = (ref: MechSockPairRef): string =>
  asFnv64Hex({ text: `${ref.trigg8} ${ref.clone ?? 'tree'}` });
