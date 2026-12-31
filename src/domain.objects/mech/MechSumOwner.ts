import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';

/**
 * .what = whose `budget.sum` it is: one role's, or the repo's
 */
export type MechSumOwner =
  | { kind: 'repo' }
  | { kind: 'role'; role: RoleLinkRef };
