import { getDuration, type IsoTimeStamp } from 'iso-time';

import { asMechCallLines } from '@src/domain.operations/mech/text/asMechCallLines';
import { asMechFigureText } from '@src/domain.operations/mech/text/asMechFigureText';
import { asMechQuarantineLiftNode } from '@src/domain.operations/mech/text/asMechQuarantineLiftNode';
import { asCountText } from '@src/utils/asCountText';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

import { asMechInvokerText } from './asMechInvokerText';
import { asMechQuarantineReasonNodes } from './asMechQuarantineReasonNodes';
import { asMechQuarantineSnoozeNodes } from './asMechQuarantineSnoozeNodes';
import { asMechReachText } from './asMechReachText';
import type { MechQuarantineNamed } from './getAllMechQuarantinesSeen';

/**
 * .what = the branches of a quarantine, by what each tells
 * .why = a readout ends on the lift, and a notice on the cost to cut. each puts the same parts in its own words, so
 *   neither has to find one by the words it prints, or by where it was
 */
export const asMechQuarantineParts = (input: {
  seen: MechQuarantineNamed;

  /** the worktree it is read in: the lift of one that binds another is run there */
  tree: string;
  now: IsoTimeStamp;
}): {
  name: string;
  whom: TreeNode;
  reasons: TreeNode[];

  /** what it calls, and since when it is refused */
  facts: TreeNode[];

  /** where its marker waits, what it turned away, and what was done about it */
  more: TreeNode[];
  lift: TreeNode;
} => {
  const { seen, now } = input;
  const { reach, call, order, refused, liftedBefore, home, snooze } = seen;
  const lift = asMechQuarantineLiftNode({
    reach,
    reason: order ? 'known' : 'unread',
  });
  const isOfPeer = reach.tree !== null && reach.tree !== input.tree;
  return {
    name: reach.skill ?? 'every skill',
    whom: asMechReachText({ reach }),
    reasons: asMechQuarantineReasonNodes({ seen }),
    facts: [
      ...asMechCallLines({ skill: reach.skill, call }),
      order
        ? asSinceText({ since: order.set.occurredAt, now })
        : 'its marker cannot be read, so it stays quarantined',
    ],
    more: [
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
      ...(snooze ? asMechQuarantineSnoozeNodes({ snooze }) : []),
      ...(home?.kind === 'package' ? [`fix in = ${home.from}`] : []),
    ],
    lift: isOfPeer ? { ...lift, text: `in that worktree, ${lift.text}` } : lift,
  };
};

const asSinceText = (input: {
  since: IsoTimeStamp;
  now: IsoTimeStamp;
}): string => {
  const age = getDuration({
    of: { range: { since: input.since, until: input.now } },
  });
  return `since ${input.since} · ${asMechFigureText({ figure: age })} ago`;
};
