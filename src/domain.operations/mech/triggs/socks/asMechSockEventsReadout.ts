import { getDuration, type IsoTimeStamp } from 'iso-time';

import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { asMechInvokerText } from '@src/domain.operations/mech/quarantine/asMechInvokerText';
import { asMechFigureText } from '@src/domain.operations/mech/text/asMechFigureText';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

import { asMechSockCauseText } from './asMechSockCauseText';
import { asMechSockRecipientText } from './asMechSockRecipientText';
import type {
  MechSockEventSeen,
  MechSockRecipientSeen,
} from './getAllMechSockEventsSeen';

const { sockTries, sockLedgerSize } = MECH_BUILTIN_LIMITS.socks;

/**
 * .what = the events of a sock → how many each recipient has, and a line for each that is listed
 *
 * .note = an event at one trigg is told on one line, and one at more has a line for each below it
 */
export const asMechSockEventsReadout = (input: {
  events: MechSockEventSeen[];
  recipients: MechSockRecipientSeen[];
  now: IsoTimeStamp;
}): TreeNode[] => {
  const { events, recipients, now } = input;
  return [
    ...recipients.flatMap(({ clone, bytes, ...counts }) => [
      [
        asMechSockRecipientText({ clone }),
        `${counts.events} ${counts.events === 1 ? 'event' : 'events'}, ${counts.kept} kept, ${counts.failed} failed`,
        `kept = ${asMechFigureText({ figure: `B ${bytes}` })} of ${sockLedgerSize}`,
      ].join(' · '),
    ]),
    ...events.flatMap((seen): TreeNode[] => {
      const { event, triggs } = seen;
      const [only, ...others] = triggs;
      const head = [
        event.exid,
        ...(event.kind === null ? [] : [event.kind]),
        asMechSockRecipientText(event),
        ...(event.dropped === null
          ? []
          : [`dropped by ${asMechInvokerText(event.dropped)}`]),
      ];
      if (only && others.length === 0)
        return [
          {
            text: [...head, asAtText({ seen: only, now })].join(' · '),
            below: asPrintedNodes({ seen: only }),
          },
        ];
      return [
        {
          text: head.join(' · '),
          below: triggs.flatMap((one) => [
            {
              text: `${one.skill ? asMechName({ address: one.skill }) : 'a trigg that is gone'} · ${asAtText({ seen: one, now })}`,
              below: asPrintedNodes({ seen: one }),
            },
          ]),
        },
      ];
    }),
  ];
};

type AtTrigg = MechSockEventSeen['triggs'][number];

/** `served · wall 0.6s · 2m ago`, `kept · 1 of 3 tries · exit 1`, `failed · 3 tries · it broke its time.wall` */
const asAtText = (input: { seen: AtTrigg; now: IsoTimeStamp }): string => {
  const { at, last } = input.seen;
  const wall = last?.report?.used.time.wall ?? null;
  const age =
    last &&
    getDuration({
      of: { range: { since: last.occurredAt, until: input.now } },
    });
  return [
    at.status,
    ...(at.status === 'kept' && at.tries > 0
      ? [`${at.tries} of ${sockTries} tries`]
      : []),
    ...(at.status === 'failed' && at.tries > 0
      ? [at.tries === 1 ? '1 try' : `${at.tries} tries`]
      : []),
    ...(at.cause === null ? [] : [asMechSockCauseText({ cause: at.cause })]),
    ...(wall ? [`wall ${asMechFigureText({ figure: wall })}`] : []),
    ...(age ? [`${asMechFigureText({ figure: age })} ago`] : []),
  ].join(' · ');
};

/** whoever is to cure it reads what it said */
const asPrintedNodes = (input: { seen: AtTrigg }): TreeNode[] => {
  const { at } = input.seen;
  return at.status !== 'served' && at.invocation !== null
    ? [
        `what the last one printed = rhx roles mech ledger --invocation ${at.invocation}`,
      ]
    : [];
};
