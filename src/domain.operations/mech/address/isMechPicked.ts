import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';

import { asMechOfAddress } from './asMechOfAddress';

/**
 * .what = whom a report is asked for; null for each
 */
export interface MechReportPick {
  role: RoleLinkRef | null;
  skill: string | null;
  trigg: string | null;
}

/**
 * .what = whether an invocation is among those that a report is asked for
 */
export const isMechPicked = (input: {
  pick: MechReportPick;
  invoked: { skill: string; trigg: string };
}): boolean => {
  const { pick, invoked } = input;
  if (pick.skill !== null && pick.skill !== invoked.skill) return false;
  if (pick.trigg !== null && pick.trigg !== invoked.trigg) return false;
  if (pick.role === null) return true;
  const mech = asMechOfAddress({ address: invoked.skill });
  return mech?.repo === pick.role.repo && mech.role === pick.role.role;
};
