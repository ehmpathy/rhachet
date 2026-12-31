import { daoMechSockEvent } from '@src/access/daos/daoMechSockEvent';
import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import {
  MechSockEventRecord,
  type MechSockRecipientRef,
} from '@src/domain.objects/mech/MechSockEventRecord';
import type { MechSockWord } from '@src/domain.objects/mech/MechSockWakeSent';
import { delFileSync } from '@src/infra/filesystem/delFileSync';

import { asMechSockEventsOfRound } from './asMechSockEventsOfRound';
import {
  getOneMechSockPairBlock,
  type MechSockPairBlock,
} from './getOneMechSockPairBlock';
import { isMechSockTriggMatched } from './isMechSockTriggMatched';
import { setMechSockEventsAtTrigg } from './setMechSockEventsAtTrigg';
import { setMechSockEventsOfPairGone } from './setMechSockEventsOfPairGone';
import { withMechSockRecipientLock } from './withMechSockRecipientLock';

/**
 * .what = the events that a pair would run next, or none and why
 *
 * .note = `trigg` is what runs them, as its file has it now
 */
export type MechSockPicked =
  | {
      word: 'picked';
      events: MechSockEventRecord[];
      trigg: Extract<MechSockPairBlock, { word: 'free' }>['trigg'];
    }
  | { word: 'none' }
  | { word: 'blocked' };

/**
 * .what = what a pair owes and may run, each event judged by the filter that is installed now
 * .why = an event that waits may outlive the filter it was kept by. one that its author has just excluded is never
 *   run by the very init that installs the exclusion (F318)
 *
 * .note = for whoever has that pair's lock
 * .note = where the pair can't run, that is written as the cause of each event it would have run; where no one is
 *   left for it, each it owes is given up on
 */
export const setMechSockEventsPicked = async (
  input: {
    recipient: MechSockRecipientRef;
    trigg8: string;
    word: MechSockWord;
    had: ReadonlySet<string>;
  },
  context: ContextMechSock,
): Promise<MechSockPicked> => {
  const { recipient, trigg8, word, had } = input;
  const { tree, runtime } = context.places;
  const ref = { tree: tree.tree, ...recipient };
  const { events: open, stale } = daoMechSockEvent.get.open(ref);
  const owed = open.filter(({ triggs }) => triggs[trigg8]?.status === 'kept');
  const picked = asMechSockEventsOfRound({ events: owed, trigg8, word, had });
  const block =
    owed.length > 0
      ? await getOneMechSockPairBlock(
          { pair: { trigg8, clone: recipient.clone } },
          context,
        )
      : null;
  if (block?.word === 'gone') {
    const { cause } = block;
    await setMechSockEventsOfPairGone({ recipient, trigg8, cause }, context);
    return { word: 'blocked' };
  }
  if (block?.word === 'wait') {
    await setMechSockEventsAtTrigg(
      {
        recipient,
        trigg8,
        exids: picked.flatMap(({ exid }) => [exid]),
        asNext: (_, at) =>
          at.status === 'kept' ? { ...at, cause: block.cause } : at,
      },
      context,
    );
    return { word: 'blocked' };
  }

  // a name that a crash left goes, and so does each event that this trigg wants no more
  const filter = block?.trigg.declared.filter ?? null;
  const isWanted = ({ kind }: MechSockEventRecord): boolean =>
    isMechSockTriggMatched({ kind, filter });
  const unwanted = owed.filter((event) => !isWanted(event));
  if (stale.length + unwanted.length > 0)
    await withMechSockRecipientLock({ recipient, runtime }, async () => {
      for (const path of daoMechSockEvent.get.open(ref).stale)
        delFileSync({ path });
      for (const { exid } of unwanted) {
        const event = daoMechSockEvent.get.one({ ...ref, exid });
        if (!event) continue;
        const { [trigg8]: _, ...triggs } = event.triggs;
        if (Object.keys(triggs).length === 0) {
          daoMechSockEvent.del({ ...ref, exid });
          continue;
        }
        daoMechSockEvent.set.upsert({
          tree: tree.tree,
          event: new MechSockEventRecord({ ...event, triggs }),
        });
      }
    });
  const events = picked.filter(isWanted);
  return events.length > 0 && block
    ? { word: 'picked', events, trigg: block.trigg }
    : { word: 'none' };
};
