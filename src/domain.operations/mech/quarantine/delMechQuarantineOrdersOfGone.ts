import type { IsoTimeStamp } from 'iso-time';

import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import type { MechTreeDir } from '@src/domain.operations/mech/invocation/genMechTreeDir';

import { delAllMechQuarantineOrders } from './delAllMechQuarantineOrders';
import {
  getAllMechQuarantineOrdersPicked,
  type MechQuarantineFound,
} from './getAllMechQuarantineOrdersPicked';

/**
 * .what = lift what was set for a clone alone, once that clone is gone; and drop each link to a worktree
 *   that is gone
 * .why = no invocation will ever be that clone's again, so such a marker would refuse no one for good
 *
 * .note = what a clone set for the whole worktree outlives it
 * .note = each lift is on record as that clone's own
 */
export const delMechQuarantineOrdersOfGone = async (
  input: { clones: string[]; now: IsoTimeStamp },
  context: { tree: MechTreeDir },
): Promise<{ lifted: MechQuarantineFound[] }> => {
  const all: MechQuarantineFound[] = [];

  // to read the links is to drop those that lead nowhere
  daoMechQuarantineOrder.trees.all();
  for (const clone of input.clones) {
    const { picked } = getAllMechQuarantineOrdersPicked(
      { pick: { skill: null, trigg: null, clone }, among: 'grove' },
      context,
    );
    const { lifted } = await delAllMechQuarantineOrders({
      found: picked,
      by: { actor: null, clone },
      now: input.now,
    });
    all.push(...lifted);
  }
  return { lifted: all };
};
