import { daoMechSockEvent } from '@src/access/daos/daoMechSockEvent';
import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import type { MechSockRecipientRef } from '@src/domain.objects/mech/MechSockEventRecord';

import { setMechSockEventRefused } from './setMechSockEventRefused';
import { setMechSockEventsAtTrigg } from './setMechSockEventsAtTrigg';

/**
 * .what = give up on all that a pair still owes: each is `failed`, on record, and a stop tells of it
 * .why = its trigg or its clone is gone, so no wake will ever serve them, and none may be lost in silence (F211, F281)
 *
 * .note = for whoever has that pair's lock
 */
export const setMechSockEventsOfPairGone = async (
  input: {
    recipient: MechSockRecipientRef;
    trigg8: string;
    cause: 'no-recipient' | 'trigg-gone';
  },
  context: ContextMechSock,
): Promise<{ count: number }> => {
  const { recipient, trigg8, cause } = input;
  const { events } = daoMechSockEvent.get.open({
    tree: context.places.tree.tree,
    ...recipient,
  });
  const exids = events.flatMap(({ exid, triggs }) =>
    triggs[trigg8]?.status === 'kept' ? [exid] : [],
  );
  await setMechSockEventsAtTrigg(
    {
      recipient,
      trigg8,
      exids,
      asNext: (_, at) => ({ ...at, status: 'failed', cause }),
    },
    context,
  );
  for (const _ of exids)
    setMechSockEventRefused({ trigg: recipient.trigg, cause }, context);
  return { count: exids.length };
};
