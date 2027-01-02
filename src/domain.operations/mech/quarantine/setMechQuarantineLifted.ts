import type { IsoTimeStamp } from 'iso-time';

import { daoMechBudgetStrikes } from '@src/access/daos/daoMechBudgetStrikes';
import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import type { MechInvoker } from '@src/domain.objects/mech/MechInvocationRecord';
import {
  type MechKeeperBoxesOfReach,
  setMechKeeperBoxesOfReach,
} from '@src/domain.operations/mech/keepers/setMechKeeperBoxesOfReach';
import { setMechQuarantineRecorded } from '@src/domain.operations/mech/ledger/setMechQuarantineRecorded';
import { asDiskRefusalOrNull } from '@src/infra/filesystem/asDiskRefusalOrNull';

import type { MechQuarantineFound } from './getAllMechQuarantineOrdersPicked';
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
  found: MechQuarantineFound;
  by: MechInvoker;
  now: IsoTimeStamp;
}): Promise<
  | { act: 'lifted'; lost: string | null; keepers: MechKeeperBoxesOfReach }
  | { act: 'gone' }
> => {
  const { found, by, now } = input;
  const { reach } = found;
  const { tree, dir } = found.tree;
  const of = reach.tree === null ? 'grove' : 'tree';
  const place =
    of === 'grove'
      ? ({ kind: 'grove' } as const)
      : ({ kind: 'tree', tree } as const);
  const places =
    of === 'grove' || dir === null
      ? [place]
      : [place, { kind: 'unwritten', runtime: dir } as const];
  const act = await withMechSkillLock(
    { skill: reach.skill, of, tree: found.tree },
    async () => {
      // a peer lifted it since it was found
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
    { act, order: reach, by, occurredAt: now, now },
    { tree: found.tree },
  );

  // what a keeper keeps up may be there again, now that no lock of the skill is had
  const keepers = await setMechKeeperBoxesOfReach({
    reach,
    act: 'lifted',
    now,
  });
  return { act, lost, keepers };
};
