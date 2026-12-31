import type { IsoTimeStamp } from 'iso-time';

import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import type { MechTreeDir } from '@src/domain.operations/mech/invocation/genMechTreeDir';

import {
  getAllMechQuarantineOrdersPicked,
  type MechQuarantinePicked,
} from './getAllMechQuarantineOrdersPicked';
import { setMechQuarantineLifted } from './setMechQuarantineLifted';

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
): Promise<{ lifted: MechQuarantinePicked[] }> => {
  const lifted: MechQuarantinePicked[] = [];

  // to read the links is to drop those that lead nowhere
  daoMechQuarantineOrder.trees.all();
  for (const clone of input.clones) {
    const { picked } = getAllMechQuarantineOrdersPicked(
      { pick: { skill: null, trigg: null, clone }, scope: 'grove' },
      context,
    );
    for (const one of picked) {
      const by = { actor: null, clone };
      const done = await setMechQuarantineLifted({
        picked: one,
        by,
        now: input.now,
      });
      if (done.act === 'lifted') lifted.push(one);
    }
  }
  return { lifted };
};
