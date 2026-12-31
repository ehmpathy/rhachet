import { daoMechSockEvent } from '@src/access/daos/daoMechSockEvent';
import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import type { MechSockRecipientRef } from '@src/domain.objects/mech/MechSockEventRecord';
import type { MechLedgerCheck } from '@src/domain.operations/mech/ledger/setMechLedgerRecord';
import type { LineConn } from '@src/infra/socket/genLineConnOfStdin';

import { asMechSockReplyLine } from './asMechSockReplyLine';
import { asMechSockWakeSent } from './asMechSockWakeSent';
import { delMechSockEventsAged } from './delMechSockEventsAged';
import {
  type ContextMechSockStart,
  execMechSockRound,
} from './execMechSockRound';
import { genMechSockReply } from './genMechSockReply';
import { getAllMechSockTriggsAwake } from './getAllMechSockTriggsAwake';

/** how often a wake looks again though the last look began naught: a peer may have each place first */
const LOOKS_IDLE_MOST = 3;

/**
 * .what = one wake of a sock: its one line answered, and then all run that this sock owes
 * .why = whoever sent it waits on the answer alone, and never on a skill (`[i017]`)
 *
 * .note = its own event is but one of what is owed: one that was left by a bad try, or by a wake that was
 *   killed, has its next go now
 * .note = a sender that left before it sent a whole line asked for naught
 */
export const execMechSockWake = async (
  input: { trigg: MechSockRecipientRef['trigg'] },
  context: ContextMechSock & {
    conn: LineConn;
    start: ContextMechSockStart;
  },
): Promise<{ checks: MechLedgerCheck[] }> => {
  const { trigg } = input;
  const { conn } = context;
  const line = await conn.getLine();
  if (line === null) {
    conn.close();
    return { checks: [] };
  }
  const sent = asMechSockWakeSent({ line });
  const checks: MechLedgerCheck[] = [];
  const answer = async (): Promise<'go-on' | 'end'> => {
    if (sent.word !== 'event') {
      conn.say(asMechSockReplyLine({ reply: { word: 'heard' } }));
      return 'go-on';
    }
    const recipient = { trigg, clone: sent.clone };
    const { reply, ledger, ...said } = await genMechSockReply(
      { recipient, line: sent.line },
      context,
    );
    conn.say(asMechSockReplyLine({ reply }));
    checks.push(...said.checks);
    if (ledger === 'due') {
      conn.close();

      // each recipient's, since a clone that ended is sent no event that would age its own
      const { tree } = context.places.tree;
      for (const one of daoMechSockEvent.get.recipients({ tree, trigg }))
        await delMechSockEventsAged({ recipient: one }, context);
    }
    return reply.word === 'kept' ? 'go-on' : 'end';
  };
  const next = await answer().finally(() => conn.close());
  if (next === 'end') return { checks };

  await execMechSockRound(
    {
      trigg,
      word: sent.word,
      of: sent.word === 'room' ? [sent.trigg8] : null,
    },
    context,
  );

  // a place may have freed just before a name was left there
  let idle = 0;
  while (idle < LOOKS_IDLE_MOST) {
    const awake = getAllMechSockTriggsAwake({ trigg }, context);
    if (awake.length === 0) break;
    const { began } = await execMechSockRound(
      { trigg, word: 'room', of: awake },
      context,
    );
    idle = began > 0 ? 0 : idle + 1;
  }
  return { checks };
};
