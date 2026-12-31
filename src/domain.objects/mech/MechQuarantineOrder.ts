import { DomainEntity } from 'domain-objects';

import type { MechBudgetStrike } from './MechBudgetStrike';
import type { MechStamp } from './MechStamp';

/**
 * .what = whom a quarantine is of: one skill, one trigg, one worktree, one clone
 *
 * .note = null for every one of its kind. a `skill` may be the address of a hook's plain command too
 */
export interface MechQuarantineReach {
  skill: string | null;
  trigg: string | null;

  /** the worktree's path; null for every worktree on this box */
  tree: string | null;

  /** a clone's whole serial */
  clone: string | null;
}

/**
 * .what = an order that each invocation it reaches is refused, till someone lifts it
 */
export interface MechQuarantineOrder extends MechQuarantineReach {
  /** when it was first set, and by whom; where strikes set it, whose invocation had the third */
  set: MechStamp;

  /** what it rests on: strikes, or the reason of whoever set it by hand */
  grounds: { strikes: MechBudgetStrike[] } | { reason: string };

  /** the last time one of the same reach was lifted; null where none was */
  liftedBefore: MechStamp | null;
}
export class MechQuarantineOrder
  extends DomainEntity<MechQuarantineOrder>
  implements MechQuarantineOrder
{
  public static unique = ['skill', 'trigg', 'tree', 'clone'] as const;
}
