import type { IsoTimeStamp } from 'iso-time';

import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import type { MechInvoker } from '@src/domain.objects/mech/MechInvocationRecord';
import {
  MechQuarantineOrder,
  type MechQuarantineReach,
} from '@src/domain.objects/mech/MechQuarantineOrder';
import {
  type MechKeeperBoxesOfReach,
  setMechKeeperBoxesOfReach,
} from '@src/domain.operations/mech/keepers/setMechKeeperBoxesOfReach';
import { setMechQuarantineRecorded } from '@src/domain.operations/mech/ledger/setMechQuarantineRecorded';
import type { MechTreeOnDisk } from '@src/domain.operations/mech/tree/genMechTreeOnDisk';

import { asMechQuarantineReasonChecked } from './asMechQuarantineReasonChecked';
import {
  type MechMarkerWritten,
  setMechQuarantineMarkerWithinLock,
} from './setMechQuarantineMarkerWithinLock';
import { withMechSkillLock } from './withMechSkillLock';

/**
 * .what = quarantine a skill, a trigg, or a skill on a trigg, by hand
 * .why = whoever sees it go wrong may stop it at once, for this worktree or for every one on the box
 *
 * .note = the same twice is one: its first date stays, and its last reason counts. so only the first is a
 *   record of its own
 */
export const setMechQuarantineOrder = async (
  input: {
    reach: Omit<MechQuarantineReach, 'tree'>;
    scope: 'tree' | 'grove';
    reason: string | null;
    by: MechInvoker;
    now: IsoTimeStamp;
  },
  context: { tree: MechTreeOnDisk },
): Promise<{
  order: MechQuarantineOrder;
  marker: MechMarkerWritten;

  /** what the ledger's disk said, where it would not take the record */
  lost: string | null;

  /** each keeper that it reaches, whose box it shut */
  keepers: MechKeeperBoxesOfReach;
}> => {
  const { reach, scope, by, now } = input;
  const { skill, trigg, clone } = reach;
  const reason = asMechQuarantineReasonChecked(input);

  const { tree, dir } = context.tree;
  const place =
    scope === 'grove'
      ? ({ kind: 'grove' } as const)
      : ({ kind: 'tree', tree } as const);
  const set = await withMechSkillLock(
    { skill, of: scope, tree: context.tree },
    async () => {
      const waits =
        scope === 'tree' && dir !== null
          ? daoMechQuarantineOrder.get.one({
              place: { kind: 'unwritten', runtime: dir },
              reach,
            })
          : null;
      const older = daoMechQuarantineOrder.get.one({ place, reach }) ?? waits;
      const first = older?.order ?? null;
      const order = new MechQuarantineOrder({
        skill,
        trigg,
        clone,
        tree: scope === 'grove' ? null : tree,
        // one that strikes set names whose invocation was struck, and that one set naught by hand
        set: {
          occurredAt: first?.set.occurredAt ?? now,
          by: first && 'reason' in first.grounds ? first.set.by : by,
        },
        grounds: { reason },
        liftedBefore: daoMechQuarantineOrder.lifted.get({ place, reach }),
      });
      const marker = setMechQuarantineMarkerWithinLock({ order }, context);
      return { order, marker, isNew: older === null };
    },
  );
  const { order, marker } = set;
  const { lost } = set.isNew
    ? await setMechQuarantineRecorded(
        { act: 'set', order, by, occurredAt: now, now },
        context,
      )
    : { lost: null };

  // what a keeper keeps up ends too, now that no lock of the skill is had. one that was cut short here, by a
  // second set
  const keepers = await setMechKeeperBoxesOfReach({
    reach: order,
    act: 'set',
    now,
  });
  return { order, marker, lost, keepers };
};
