import { daoMechSockEvent } from '@src/access/daos/daoMechSockEvent';
import { daoMechSockPairAsk } from '@src/access/daos/daoMechSockPairAsk';
import type {
  MechSockEventAtTrigg,
  MechSockEventRecord,
  MechSockRecipientRef,
} from '@src/domain.objects/mech/MechSockEventRecord';
import type { MechTriggInstalled } from '@src/domain.objects/mech/MechTriggInstalled';
import { getAllMechSockEventAtTriggs } from '@src/domain.operations/mech/triggs/socks/getAllMechSockEventAtTriggs';
import { genLookupMade } from '@src/utils/genLookupMade';

import type { MechNoticeLook } from './genMechNoticeLook';

/**
 * .what = one trigg of a sock and one recipient, with each event of theirs that isn't done
 */
export interface MechSockPairOpen {
  recipient: MechSockRecipientRef;
  trigg8: string;

  /** what a unit says of it; null where none names it any more */
  installed: MechTriggInstalled | null;

  /** the last ask about it, as it was before the events were read */
  ask: string | null;

  /** the oldest first */
  events: { event: MechSockEventRecord; at: MechSockEventAtTrigg }[];
}

/**
 * .what = each such pair here
 * .why = an event that failed, and one that waits, are told by the same few files
 */
export const getAllMechSockPairsOpen = (
  look: Pick<MechNoticeLook, 'places' | 'units'>,
): MechSockPairOpen[] => {
  const { runtime, tree } = look.places;
  const asks =
    runtime === null ? null : daoMechSockPairAsk.get.all({ runtime });
  const installed = look.units.flatMap(({ triggs }) => triggs);
  const getOneInstalled = (trigg8: string): MechTriggInstalled | null =>
    installed.find((one) => one.trigg8 === trigg8) ?? null;
  const pairs = genLookupMade<
    { recipient: MechSockRecipientRef; trigg8: string },
    MechSockPairOpen
  >({
    make: ({ recipient, trigg8 }) => ({
      recipient,
      trigg8,
      events: [],
      installed: getOneInstalled(trigg8),
      ask: asks?.of({ trigg8, clone: recipient.clone }) ?? null,
    }),
  });
  const recipients = daoMechSockEvent.get.recipientsOpen({
    tree: tree.tree,
    trigg: null,
  });
  for (const { trigg, clone } of recipients) {
    const recipient = { trigg, clone };
    const { events } = daoMechSockEvent.get.open({
      tree: tree.tree,
      ...recipient,
    });
    events.sort((a, b) => Date.parse(a.observedAt) - Date.parse(b.observedAt));
    for (const event of events)
      for (const { trigg8, at } of getAllMechSockEventAtTriggs({
        event,
        skillOf: (one) => getOneInstalled(one.trigg8)?.skill ?? null,
      }))
        pairs.get({ recipient, trigg8 }).events.push({ event, at });
  }
  return pairs.all();
};
