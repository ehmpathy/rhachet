import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechSockRecipientRef } from '@src/domain.objects/mech/MechSockEventRecord';
import type { MechSockReply } from '@src/domain.objects/mech/MechSockReply';
import type { MechLedgerCheck } from '@src/domain.operations/mech/ledger/setMechLedgerRecord';

import { asMechSockLineChecked } from './asMechSockLineChecked';
import { isMechSockOnItsWay } from './isMechSockOnItsWay';
import { setMechSockEventRefused } from './setMechSockEventRefused';
import { setMechSockLine } from './setMechSockLine';

/**
 * .what = one event sent to a sock, and what became of it, by the time this is over
 * .why = its sender may forget it once it is told so, and not before (`[i018]`)
 *
 * .note = the line is looked at here first: one that is too large would be cut off midway, and its reply lost
 * .note = null where no one answered in time: it isn't known to be kept, so it is to be sent again
 */
export const setMechSockEvent = async (
  input: { recipient: MechSockRecipientRef; line: string },
  context: ContextMechSock & { path: string },
): Promise<{ reply: MechSockReply | null; checks: MechLedgerCheck[] }> => {
  const { recipient } = input;
  const { trigg, clone } = recipient;
  const asRefused = (
    cause: Parameters<typeof setMechSockEventRefused>[0]['cause'],
  ): { reply: MechSockReply; checks: MechLedgerCheck[] } => ({
    reply: { word: 'refused', cause, by: [] },
    checks: [setMechSockEventRefused({ trigg, cause }, context).check],
  });

  // a break within json is a space between two words of it, and the wire has one line per event
  const line = input.line.trim().replace(/\r?\n/g, ' ');
  const { lack: lackOfLine } = asMechSockLineChecked({ line });
  if (lackOfLine !== null) return asRefused(lackOfLine);

  const { reply, lack } = await setMechSockLine(
    {
      trigg,
      sent: { word: 'event', clone, line },
      wait: MECH_BUILTIN_LIMITS.socks.sockReplyWait,
      atAbsent: async () =>
        (await isMechSockOnItsWay({ recipient }, context)) ? 'wait' : 'give-up',
    },
    context.places,
  );
  if (lack === 'no-sock') return asRefused('no-sock');
  return { reply, checks: [] };
};
