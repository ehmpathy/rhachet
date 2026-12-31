import { daoMechSockEvent } from '@src/access/daos/daoMechSockEvent';
import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import {
  type MechSockEventAtTrigg,
  MechSockEventRecord,
  type MechSockRecipientRef,
} from '@src/domain.objects/mech/MechSockEventRecord';

import { withMechSockRecipientLock } from './withMechSockRecipientLock';

/** how many are written under one lock: each is a sync or two, and a sender waits as long as they all take */
const PER_LOCK = 50;

/**
 * .what = what one trigg has made of some events, written to each one's file
 * .why = a peer trigg may have written its own part of the same file meanwhile. so each is read again under the
 *   lock, and this part alone is changed
 *
 * .note = one that is gone, or that has this trigg no more, is passed over
 */
export const setMechSockEventsAtTrigg = async (
  input: {
    recipient: MechSockRecipientRef;
    trigg8: string;
    exids: string[];
    asNext: (exid: string, at: MechSockEventAtTrigg) => MechSockEventAtTrigg;
  },
  context: Pick<ContextMechSock, 'places'>,
): Promise<void> => {
  const { recipient, trigg8, asNext } = input;
  const { tree, runtime } = context.places;
  for (let from = 0; from < input.exids.length; from += PER_LOCK)
    await withMechSockRecipientLock({ recipient, runtime }, async () => {
      for (const exid of input.exids.slice(from, from + PER_LOCK)) {
        const ref = { tree: tree.tree, ...recipient, exid };
        const event = daoMechSockEvent.get.one(ref);
        const at = event?.triggs[trigg8];
        if (!event || !at) continue;
        const next = asNext(exid, at);
        if (JSON.stringify(next) === JSON.stringify(at)) continue;
        daoMechSockEvent.set.upsert({
          tree: tree.tree,
          event: new MechSockEventRecord({
            ...event,
            triggs: { ...event.triggs, [trigg8]: next },
          }),
        });
      }
    });
};
