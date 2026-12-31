import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import type { MechSockEventRefusedRecord } from '@src/domain.objects/mech/MechSockEventRefusedRecord';
import {
  type MechLedgerCheck,
  setMechLedgerRecord,
} from '@src/domain.operations/mech/ledger/setMechLedgerRecord';

/**
 * .what = one event that was turned away, or given up on with no skill invoked, on record
 */
export const setMechSockEventRefused = (
  input: Pick<MechSockEventRefusedRecord, 'trigg' | 'cause'>,
  context: ContextMechSock,
): { check: MechLedgerCheck } => {
  const now = context.getNow();
  return setMechLedgerRecord({
    record: {
      kind: 'event-refused',
      occurredAt: now,
      observedAt: now,
      tree: context.places.tree.tree,
      invoked: null,
      ...input,
    },
    now,
  });
};
