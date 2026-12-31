import { asDurationInWords, getDuration, type IsoTimeStamp } from 'iso-time';

import type { MechQuarantineSnooze } from '@src/domain.objects/mech/MechQuarantineSnooze';
import { asMechFigureText } from '@src/domain.operations/mech/invocation/asMechFigureText';
import { asMechBudgetStrikeWindow } from '@src/domain.operations/mech/strike/asMechBudgetStrikeWindow';
import { asCountText } from '@src/utils/asCountText';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

import { asMechInvokerText } from './asMechInvokerText';
import { asMechQuarantineDelCall } from './asMechQuarantineDelCall';
import { asMechStrikeText } from './asMechQuarantineRefusedText';
import { asMechReachText } from './asMechReachText';
import type {
  MechQuarantineNamed,
  MechQuarantineSeen,
} from './getAllMechQuarantinesSeen';

/**
 * .what = a quarantine → its branch: whom it reaches, why, since when, and how to lift it
 * .why = whoever finds a skill refused can act on this alone
 */
export const asMechQuarantineReadout = (input: {
  seen: MechQuarantineSeen;
  now: IsoTimeStamp;
}): TreeNode => {
  const { seen, now } = input;
  if (seen.kind === 'unnamed')
    return {
      text: 'one that names no one, and binds all the same',
      below: [
        `marker = ${seen.marker}`,
        'its text cannot be read, and its name was too long for a path',
        'the next call it refuses prints the command that lifts it',
      ],
    };
  const { reach, order, refused, liftedBefore, home, snooze } = seen;
  return {
    text: reach.skill ?? 'every skill',
    below: [
      asMechReachText({ reach }),
      order
        ? asSinceText({ since: order.set.occurredAt, now })
        : 'its marker cannot be read, so it stays quarantined',
      ...asWhyNodes({ seen }),
      ...(seen.place === 'unwritten'
        ? ['its marker waits in ram, since the disk would not take it']
        : []),
      ...(refused.count > 0
        ? [
            `refused = ${refused.past ? 'more than ' : ''}${asCountText({ count: refused.count, of: 'call' })} since`,
          ]
        : []),
      ...(liftedBefore
        ? [
            `lifted before = at ${liftedBefore.occurredAt}, by ${asMechInvokerText(liftedBefore)}`,
          ]
        : []),
      ...(snooze ? asSnoozeNodes({ snooze }) : []),
      ...(home?.kind === 'package' ? [`fix in = ${home.from}`] : []),
      { text: 'del with', below: [asMechQuarantineDelCall({ reach })] },
    ],
  };
};

/**
 * .what = till when a reminder is quiet, by whom, and why
 */
export const asSnoozeNodes = (input: {
  snooze: MechQuarantineSnooze;
}): TreeNode[] => [
  {
    text: `snoozed till ${input.snooze.range.until}, by ${asMechInvokerText(input.snooze)}`,
    below: [`why = ${input.snooze.reason}`],
  },
];

const asSinceText = (input: {
  since: IsoTimeStamp;
  now: IsoTimeStamp;
}): string => {
  const age = getDuration({
    of: { range: { since: input.since, until: input.now } },
  });
  return `since ${input.since} · ${asMechFigureText({ figure: age })} ago`;
};

const asWhyNodes = (input: { seen: MechQuarantineNamed }): TreeNode[] => {
  const { order, reach, marker } = input.seen;
  if (!order) return [`marker = ${marker}`];
  if ('reason' in order.grounds)
    return [
      `why = ${order.grounds.reason}`,
      `set by = ${asMechInvokerText(order.set)}, by hand`,
    ];
  const { strikes } = order.grounds;
  const window = asDurationInWords(
    asMechBudgetStrikeWindow({ trigg: order.trigg ?? reach.trigg ?? 'call' }),
  );
  return [
    {
      text: `why = ${asCountText({ count: strikes.length, of: 'strike' })} in ${window}`,
      below: strikes.flatMap((strike) => [
        `${strike.occurredAt} · ${asMechStrikeText({ strike })}`,
      ]),
    },
  ];
};
