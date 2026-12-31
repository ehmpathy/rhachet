import { daoMechSockEvent } from '@src/access/daos/daoMechSockEvent';
import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import type {
  MechSockEventRecord,
  MechSockRecipientRef,
} from '@src/domain.objects/mech/MechSockEventRecord';

import { withMechSockRecipientLock } from './withMechSockRecipientLock';

/** how many are written under one lock: each is a sync or two, and a sender waits as long as they all take */
const PER_LOCK = 50;

/**
 * .what = some events of one recipient, each read under its lock, and written again where it is to differ
 * .why = a peer may have written the same file meanwhile, so what it is to be is asked of what it is by then
 *
 * .note = `asNext`: the event as it is to be, or null to leave it be. it is given null for one that isn't there
 */
export const setMechSockEventsEach = async (
  input: {
    recipient: MechSockRecipientRef;
    exids: string[];
    asNext: (
      event: MechSockEventRecord | null,
      exid: string,
    ) => MechSockEventRecord | null;
  },
  context: Pick<ContextMechSock, 'places'>,
): Promise<void> => {
  const { recipient, exids, asNext } = input;
  const { tree, runtime } = context.places;
  for (let from = 0; from < exids.length; from += PER_LOCK)
    await withMechSockRecipientLock({ recipient, runtime }, async () => {
      for (const exid of exids.slice(from, from + PER_LOCK)) {
        const ref = { tree: tree.tree, ...recipient, exid };
        const next = asNext(daoMechSockEvent.get.one(ref), exid);
        if (next) daoMechSockEvent.set.upsert({ tree: tree.tree, event: next });
      }
    });
};
