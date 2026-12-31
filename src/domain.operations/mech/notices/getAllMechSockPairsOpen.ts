import { daoMechSockEvent } from '@src/access/daos/daoMechSockEvent';
import { daoMechSockPairAsk } from '@src/access/daos/daoMechSockPairAsk';
import type {
  MechSockEventAtTrigg,
  MechSockEventRecord,
  MechSockRecipientRef,
} from '@src/domain.objects/mech/MechSockEventRecord';
import type { MechTriggInstalled } from '@src/domain.objects/mech/MechTriggInstalled';
import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { asMechSockRecipientText } from '@src/domain.operations/mech/triggs/socks/asMechSockEventsReadout';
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
  const pairs = genLookupMade<
    { recipient: MechSockRecipientRef; trigg8: string },
    MechSockPairOpen
  >({
    make: ({ recipient, trigg8 }) => ({
      ...{ recipient, trigg8, events: [] },
      installed: installed.find((one) => one.trigg8 === trigg8) ?? null,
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
      for (const [trigg8, at] of Object.entries(event.triggs))
        pairs.get({ recipient, trigg8 }).events.push({ event, at });
  }
  return pairs.all();
};

/** the same letters for as long as that pair is there */
export const asAboutOfPair = (pair: MechSockPairOpen): string =>
  [pair.recipient.trigg, pair.trigg8, pair.recipient.clone ?? 'tree'].join(' ');

/** `sock://github.events · say.hello · for the tree` */
export const asTextOfPair = (pair: MechSockPairOpen): string =>
  [
    pair.recipient.trigg,
    pair.installed
      ? asMechName({ address: pair.installed.skill })
      : 'a trigg that is gone',
    asMechSockRecipientText(pair.recipient),
  ].join(' · ');

/** what the last invocation of an event wrote, by the command that prints it */
export const asPrintedNodesOfAt = (at: MechSockEventAtTrigg): string[] =>
  at.invocation === null
    ? []
    : [
        `what its last one printed = rhx roles mech ledger --invocation ${at.invocation}`,
      ];
