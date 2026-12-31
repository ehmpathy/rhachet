import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import {
  type MechSockEventAtTrigg,
  MechSockEventRecord,
  type MechSockRecipientRef,
} from '@src/domain.objects/mech/MechSockEventRecord';

import { setMechSockEventsEach } from './setMechSockEventsEach';

/**
 * .what = what one trigg has made of some events, written to each one's file
 * .why = a peer trigg may have written its own part of the same file meanwhile. so this part alone is changed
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
  const { recipient, trigg8, exids } = input;
  await setMechSockEventsEach(
    {
      recipient,
      exids,
      asNext: (event, exid) => {
        const at = event?.triggs[trigg8];
        if (!event || !at) return null;
        const next = input.asNext(exid, at);
        return JSON.stringify(next) === JSON.stringify(at)
          ? null
          : new MechSockEventRecord({
              ...event,
              triggs: { ...event.triggs, [trigg8]: next },
            });
      },
    },
    context,
  );
};
