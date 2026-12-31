import type { IsoTimeStamp } from 'iso-time';

import { daoMechBudgetStrikes } from '@src/access/daos/daoMechBudgetStrikes';
import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import type { MechInvoker } from '@src/domain.objects/mech/MechInvocationRecord';
import { setMechQuarantineRecorded } from '@src/domain.operations/mech/ledger/setMechQuarantineRecorded';
import { asDiskRefusalOrNull } from '@src/infra/filesystem/asDiskRefusalOrNull';

import type { MechQuarantinePicked } from './getAllMechQuarantineOrdersPicked';
import { withMechSkillLock } from './withMechSkillLock';

/**
 * .what = lift one quarantine: its marker, the strikes it rests on, its snooze, and its copy in ram
 * .why = a `del` and a clone that is gone lift the same way, each on record with who did it (`[i013]`)
 *
 * .note = the date of the lift is there before the marker goes. so a strike from before it, settled late,
 *   never counts, and a crash between the two leaves it quarantined, for a next `del`
 * .note = a full disk keeps no one from a lift: that date alone is then not there
 */
export const setMechQuarantineLifted = async (input: {
  picked: MechQuarantinePicked;
  by: MechInvoker;
  now: IsoTimeStamp;
}): Promise<{ act: 'lifted'; lost: string | null } | { act: 'gone' }> => {
  const { picked, by, now } = input;
  const { reach, of } = picked;
  const { tree, dir } = picked.tree;
  const place =
    of === 'grove'
      ? ({ kind: 'grove' } as const)
      : ({ kind: 'tree', tree } as const);
  const places =
    of === 'grove'
      ? [place]
      : [place, { kind: 'unwritten', runtime: dir } as const];
  const act = await withMechSkillLock(
    { skill: reach.skill, of, tree: picked.tree },
    async () => {
      // a peer lifted it since it was picked
      const isThere = places.some(
        (one) => daoMechQuarantineOrder.get.one({ place: one, reach }) !== null,
      );
      if (!isThere) return 'gone';
      try {
        daoMechQuarantineOrder.lifted.set({
          place,
          reach,
          lifted: { occurredAt: now, by },
        });
      } catch (error) {
        if (asDiskRefusalOrNull({ error }) === null) throw error;
      }
      if (of === 'tree') {
        daoMechBudgetStrikes.del({ tree, reach });
        daoMechQuarantineOrder.snooze.del({ tree, of, reach });
      }
      for (const one of places)
        daoMechQuarantineOrder.del({ place: one, reach });
      return 'lifted';
    },
  );
  if (act === 'gone') return { act };
  const { lost } = await setMechQuarantineRecorded(
    {
      act,
      order: { ...reach, tree: of === 'grove' ? null : tree },
      by,
      occurredAt: now,
      now,
    },
    { tree: picked.tree },
  );
  return { act, lost };
};
