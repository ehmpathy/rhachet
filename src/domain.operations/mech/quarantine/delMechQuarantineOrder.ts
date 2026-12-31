import type { IsoTimeStamp } from 'iso-time';

import type { MechQuarantineMarker } from '@src/access/daos/daoMechQuarantineOrder';
import type { MechInvoker } from '@src/domain.objects/mech/MechInvocationRecord';
import type { MechTreeDir } from '@src/domain.operations/mech/invocation/genMechTreeDir';

import {
  getAllMechQuarantineOrdersPicked,
  type MechQuarantinePick,
  type MechQuarantinePicked,
} from './getAllMechQuarantineOrdersPicked';
import { setMechQuarantineLifted } from './setMechQuarantineLifted';

/**
 * .what = lift each quarantine that a pick takes, and say which wider one still refuses
 * .why = a lift inside a wider one would look done, and the next call would be refused all the same
 *
 * .note = it lifts whatever is there, by strikes or by hand, and one that can't be read too
 * .note = twice is once: with none there, it lifts none
 */
export const delMechQuarantineOrder = async (
  input: {
    pick: MechQuarantinePick;
    scope: 'tree' | 'grove';
    by: MechInvoker;
    now: IsoTimeStamp;
  },
  context: { tree: MechTreeDir },
): Promise<{
  lifted: MechQuarantinePicked[];
  wider: MechQuarantineMarker[];

  /** what the ledger's disk said, where it would not take a record */
  lost: string | null;
}> => {
  const { by, now } = input;
  const { picked, wider } = getAllMechQuarantineOrdersPicked(input, context);
  const lifted: MechQuarantinePicked[] = [];
  let lost: string | null = null;
  for (const one of picked) {
    const done = await setMechQuarantineLifted({ picked: one, by, now });
    if (done.act === 'gone') continue;
    lifted.push(one);
    lost = lost ?? done.lost;
  }
  return { lifted, wider, lost };
};
