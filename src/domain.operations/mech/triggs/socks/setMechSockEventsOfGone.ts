import { daoMechSockEvent } from '@src/access/daos/daoMechSockEvent';
import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import type { MechSockRecipientRef } from '@src/domain.objects/mech/MechSockEventRecord';
import { getAllMechTriggsSighted } from '@src/domain.operations/mech/triggs/getAllMechTriggsSighted';

import { getOneMechSockPairBlock } from './getOneMechSockPairBlock';
import { setMechSockEventsOfPairGone } from './setMechSockEventsOfPairGone';
import { withMechSockPairTurn } from './withMechSockPairTurn';

/**
 * .what = each event that is owed by a trigg that no unit names any more, or to a clone that has exited, given up on
 * .why = no wake will ever serve it, and none may be lost in silence. a sync has just written the units, so it
 *   is the one to say so (F211, F281)
 *
 * .note = a pair that a wake is at work on is that wake's to settle: it has our word, and looks again as it ends
 * .note = an invocation that outlived its wake has its events left as they are, for the next wake or sync
 * .note = `toAsk`: a word came for a pair as we had it, and we run naught. so its sock is to be asked again
 */
export const setMechSockEventsOfGone = async (
  _input: Record<string, never>,
  context: ContextMechSock,
): Promise<{ count: number; toAsk: MechSockRecipientRef['trigg'][] }> => {
  const { tree, runtime } = context.places;
  const recipients = daoMechSockEvent.get.recipientsOpen({
    tree: tree.tree,
    trigg: null,
  });
  if (recipients.length === 0) return { count: 0, toAsk: [] };
  const { triggs, view } = await getAllMechTriggsSighted(
    context.places,
    context.cli,
  );
  let count = 0;
  const toAsk = new Set<MechSockRecipientRef['trigg']>();
  for (const recipient of recipients) {
    const { clone, trigg } = recipient;
    const isHere =
      clone === null || view.clones.some(({ serial }) => serial === clone);
    const own = triggs.filter(
      ({ installed }) => clone !== null || installed.carrier === 'tree',
    );
    const { events } = daoMechSockEvent.get.open({
      tree: tree.tree,
      ...recipient,
    });
    const owed = new Set(
      events.flatMap((event) =>
        Object.entries(event.triggs).flatMap(([trigg8, { status }]) =>
          status === 'kept' ? [trigg8] : [],
        ),
      ),
    );
    for (const trigg8 of owed) {
      if (isHere && own.some(({ installed }) => installed.trigg8 === trigg8))
        continue;
      let turns = 0;
      const { turn, ...had } = await withMechSockPairTurn(
        { pair: { trigg8, clone }, word: 'room', runtime },
        async () => {
          turns += 1;
          const block = await getOneMechSockPairBlock(
            { pair: { trigg8, clone } },
            context,
          );
          if (block.word !== 'gone') return;
          const { cause } = block;
          const gone = await setMechSockEventsOfPairGone(
            { recipient, trigg8, cause },
            context,
          );
          count += gone.count;
        },
      );
      const isAsked = 'word' in had && had.word !== 'room';
      if (turn === 'ours' && (turns > 1 || isAsked)) toAsk.add(trigg);
    }
  }
  return { count, toAsk: [...toAsk] };
};
