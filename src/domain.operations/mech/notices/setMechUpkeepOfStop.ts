import type { IsoTimeStamp } from 'iso-time';

import type { MechOverhead } from '@src/domain.objects/mech/MechInvocationRecord';
import type { MechUpkeepRecord } from '@src/domain.objects/mech/MechUpkeepRecord';
import { setMechLedgerRecord } from '@src/domain.operations/mech/ledger/setMechLedgerRecord';
import { setMechLedgerWithinLimit } from '@src/domain.operations/mech/ledger/setMechLedgerWithinLimit';
import { withDiskRefusalAsNull } from '@src/infra/filesystem/withDiskRefusalAsNull';

import type { MechNoticeLook } from './genMechNoticeLook';

/**
 * .what = one record of what a look for notices cost, or a join of a stop's words
 * .why = each start of a program of ours costs the box, so `statistics` can say how much (F339, F353)
 *
 * .note = a ledger that the disk refuses costs that record alone, and never the words
 */
export const setMechUpkeepOfStop = async (
  input: {
    task: Extract<MechUpkeepRecord['task'], 'notices' | 'words'>;
    overhead: MechOverhead;
    now: IsoTimeStamp;
  },
  context: Pick<MechNoticeLook, 'places'>,
): Promise<void> => {
  const { task, overhead, now } = input;
  const { tree, runtime } = context.places;
  const done = withDiskRefusalAsNull(() =>
    setMechLedgerRecord({
      record: {
        kind: 'upkeep',
        occurredAt: now,
        observedAt: now,
        tree: tree.tree,
        task,
        overhead,
      },
      now,
    }),
  );
  if (done?.check === 'due' && runtime !== null)
    await setMechLedgerWithinLimit({ now }, { tree: { dir: runtime } });
};
