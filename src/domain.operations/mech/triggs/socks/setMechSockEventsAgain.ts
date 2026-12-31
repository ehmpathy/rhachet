import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import type { MechSockRecipientRef } from '@src/domain.objects/mech/MechSockEventRecord';
import { setMechSockPairsAsked } from '@src/domain.operations/mech/notices/setMechSockPairsAsked';

import {
  asMechSockEventAgain,
  type MechSockEventAgainWord,
} from './asMechSockEventAgain';
import {
  getAllMechSockExidsPicked,
  type MechSockEventsPick,
} from './getAllMechSockExidsPicked';
import { getAllMechSockTriggsOfRecipient } from './getAllMechSockTriggsOfRecipient';
import { setMechSockEventsEach } from './setMechSockEventsEach';

/**
 * .what = events that failed, each owed once more with all its tries; and what came of each
 *
 * .note = `no-recipient`: no one is left to have them, so none was changed. a `del` is their one way out
 * .note = the caller asks the sock once this is over: an event that is owed is run by a wake alone
 */
export const setMechSockEventsAgain = async (
  input: { recipient: MechSockRecipientRef; pick: MechSockEventsPick },
  context: ContextMechSock,
): Promise<{
  events: { exid: string; word: MechSockEventAgainWord | 'absent' }[];
  lack: 'no-recipient' | null;
}> => {
  const { recipient, pick } = input;
  const { lack, ...triggs } = await getAllMechSockTriggsOfRecipient(
    { recipient },
    context,
  );
  if (lack === 'no-recipient') return { events: [], lack };
  const events: { exid: string; word: MechSockEventAgainWord | 'absent' }[] =
    [];
  const trigg8s: string[] = [];
  await setMechSockEventsEach(
    {
      recipient,
      exids: getAllMechSockExidsPicked({ recipient, pick }, context),
      asNext: (event, exid) => {
        const next = event
          ? asMechSockEventAgain({ event, ...triggs })
          : ({ word: 'absent', event: null } as const);
        events.push({ exid, word: next.word });
        if (next.event) trigg8s.push(...Object.keys(next.event.triggs));
        return next.event;
      },
    },
    context,
  );

  // one that fails once more is news, though its pair was told of in this very turn
  setMechSockPairsAsked({ clone: recipient.clone, trigg8s }, context);
  return { events, lack: null };
};
