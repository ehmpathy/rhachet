import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import type { MechSockEventRefusedRecord } from '@src/domain.objects/mech/MechSockEventRefusedRecord';
import {
  type MechLedgerCheck,
  setMechLedgerRecord,
} from '@src/domain.operations/mech/ledger/setMechLedgerRecord';
import { withDiskRefusalAsNull } from '@src/infra/filesystem/withDiskRefusalAsNull';

/**
 * .what = one event that was turned away, or given up on with no skill invoked, on record
 *
 * .note = a disk that won't take the record costs that record alone. its sender is told why all the same, or it
 *   would hear no reply, and send a line again that no one can ever keep
 */
export const setMechSockEventRefused = (
  input: Pick<MechSockEventRefusedRecord, 'trigg' | 'cause'>,
  context: ContextMechSock,
): { check: MechLedgerCheck } => {
  const now = context.getNow();
  const done = withDiskRefusalAsNull(() =>
    setMechLedgerRecord({
      record: {
        kind: 'event-refused',
        occurredAt: now,
        observedAt: now,
        tree: context.places.tree.tree,
        invoked: null,
        ...input,
      },
      now,
    }),
  );
  return done ?? { check: 'not-due' };
};
