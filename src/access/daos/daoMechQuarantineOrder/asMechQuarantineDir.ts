import { MECH_CACHE_DIR } from '@src/domain.objects/mech/MECH_CACHE_DIR';
import { getHomeDir } from '@src/infra/getHomeDir';

import { join } from 'node:path';

/**
 * .what = the dir that one layout of quarantines is in
 *
 * .note = `unwritten` is where a marker waits that its worktree's disk would not take: in that worktree's
 *   runtime dir, which is in ram
 */
export type MechQuarantinePlace =
  | { kind: 'tree'; tree: string }
  | { kind: 'grove' }
  | { kind: 'unwritten'; runtime: string };

/**
 * .what = the dir at the root of one layout of quarantines
 * .why = whoever reads each one there, or tells of a dir that took none, names it alike
 */
export const asMechQuarantineDir = (input: {
  place: MechQuarantinePlace;
}): string => {
  const { place } = input;
  if (place.kind === 'grove') return join(getHomeDir(), '.rhachet/quarantine');
  if (place.kind === 'unwritten') return join(place.runtime, 'unwritten');
  return join(place.tree, MECH_CACHE_DIR, 'quarantine');
};
