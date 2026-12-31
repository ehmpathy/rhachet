import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import type { MechInvoker } from '@src/domain.objects/mech/MechInvocationRecord';
import {
  MechSockEventRecord,
  type MechSockRecipientRef,
} from '@src/domain.objects/mech/MechSockEventRecord';
import { setMechSockPairsAsked } from '@src/domain.operations/mech/notices/setMechSockPairsAsked';

import {
  getAllMechSockExidsPicked,
  type MechSockEventsPick,
} from './getAllMechSockExidsPicked';
import { setMechSockEventsEach } from './setMechSockEventsEach';

/**
 * .what = what came of an ask to be told of an event no more
 *
 * .note = `owed`: some trigg has it yet to run, and a `kept` event is never lost (`[i018]`). `served`: no one is told
 *   of it as it is
 */
export type MechSockEventDropWord = 'dropped' | 'owed' | 'served' | 'absent';

/**
 * .what = events that failed, and that no one is to be told of any more; each says who dropped it, and when
 * .why = an event that no skill can ever take has an end too, by one command (F171)
 *
 * .note = twice is once: the first stamp stays. its exid stays too, so it is a `repeat` where it is sent again
 */
export const setMechSockEventsDropped = async (
  input: {
    recipient: MechSockRecipientRef;
    pick: MechSockEventsPick;
    by: MechInvoker;
  },
  context: ContextMechSock,
): Promise<{ events: { exid: string; word: MechSockEventDropWord }[] }> => {
  const { recipient, pick, by } = input;
  const events: { exid: string; word: MechSockEventDropWord }[] = [];
  const trigg8s: string[] = [];
  await setMechSockEventsEach(
    {
      recipient,
      exids: getAllMechSockExidsPicked({ recipient, pick }, context),
      asNext: (event, exid) => {
        const word = asDropWord(event);
        events.push({ exid, word });
        if (!event || word !== 'dropped' || event.dropped !== null) return null;
        trigg8s.push(...Object.keys(event.triggs));
        return new MechSockEventRecord({
          ...event,
          dropped: { occurredAt: context.getNow(), by },
        });
      },
    },
    context,
  );

  // what fails of these pairs after this is news, though they were told of in this very turn
  setMechSockPairsAsked({ clone: recipient.clone, trigg8s }, context);
  return { events };
};

const asDropWord = (
  event: MechSockEventRecord | null,
): MechSockEventDropWord => {
  if (!event) return 'absent';
  if (event.dropped) return 'dropped';
  const all = Object.values(event.triggs);
  if (all.some(({ status }) => status === 'kept')) return 'owed';
  return all.every(({ status }) => status === 'served') ? 'served' : 'dropped';
};
