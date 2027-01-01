import type { IsoTimeStamp } from 'iso-time';

import type { MechInvoker } from '@src/domain.objects/mech/MechInvocationRecord';
import type { MechQuarantineReach } from '@src/domain.objects/mech/MechQuarantineOrder';
import type { MechQuarantineRecord } from '@src/domain.objects/mech/MechQuarantineRecord';
import type { MechTreeDir } from '@src/domain.operations/mech/tree/genMechTreeDir';
import { asDiskRefusalOrNull } from '@src/infra/filesystem/asDiskRefusalOrNull';

import { asMechRecordText } from './asMechRecordText';
import { asMechRecordTree } from './asMechRecordTree';
import { setMechLedgerRecord } from './setMechLedgerRecord';
import { setMechLedgerWithinLimit } from './setMechLedgerWithinLimit';

/**
 * .what = a quarantine that was set, or lifted, put on record: of whom, by whom, and when
 * .why = whoever finds a skill that ran free for a day can read who let it (`[i013]`)
 *
 * .note = by then it is set, or lifted. so a disk that won't take the record is told of, and undoes naught
 */
export const setMechQuarantineRecorded = async (
  input: {
    act: MechQuarantineRecord['act'];
    order: MechQuarantineReach;
    by: MechInvoker;
    occurredAt: IsoTimeStamp;
    now: IsoTimeStamp;
  },
  context: { tree: MechTreeDir },
): Promise<{ lost: string | null }> => {
  const { act, order, by, occurredAt, now } = input;
  const { skill, trigg, tree, clone } = order;
  const own = asMechRecordTree(context.tree);
  try {
    const { check } = setMechLedgerRecord({
      now,
      record: {
        kind: 'quarantine',
        occurredAt,
        observedAt: now,
        tree: own,
        act,
        order: {
          skill: skill && asMechRecordText({ text: skill, of: 'skill' }),
          trigg: trigg && asMechRecordText({ text: trigg, of: 'trigg' }),
          tree: tree === null ? null : own,
          clone,
        },
        by: {
          actor: by.actor && asMechRecordText({ text: by.actor, of: 'actor' }),
          clone: by.clone,
        },
      },
    });
    if (check === 'due') await setMechLedgerWithinLimit({ now }, context);
    return { lost: null };
  } catch (error) {
    const lost = asDiskRefusalOrNull({ error });
    if (lost === null) throw error;
    return { lost };
  }
};
