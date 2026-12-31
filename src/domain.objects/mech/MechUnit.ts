import type { MechTriggInstalled, MechUnitKind } from './MechTriggInstalled';

/**
 * .what = one unit of the os, and the triggs of this worktree that it is for
 * .why = a cron has one of its own, so a slow one never costs a peer its tick. a sock has one for each address,
 *   since one path may be listened to once (F177)
 */
export interface MechUnit {
  kind: MechUnitKind;

  /** the address that each of its triggs is on */
  trigg: string;

  /** one of them for a cron; for a sock, one at least */
  triggs: MechTriggInstalled[];
}
