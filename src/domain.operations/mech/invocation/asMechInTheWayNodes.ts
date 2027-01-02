import type { IsoTimeStamp } from 'iso-time';

import { asMechAliveText } from '@src/domain.operations/mech/text/asMechAliveText';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

import type { MechInvocationAliveSince } from './getAllMechInvocationsAliveSince';

/** the oldest few are told: one that hangs is among them */
const MOST_SHOWN = 3;

/**
 * .what = who has the room that an invocation did not find, as branches; none where no one has it by now
 */
export const asMechInTheWayNodes = (input: {
  /** the oldest first */
  alive: MechInvocationAliveSince[];
  now: IsoTimeStamp;
}): TreeNode[] => {
  const { alive, now } = input;
  if (alive.length === 0) return [];
  const over = alive.length - MOST_SHOWN;
  return [
    {
      text:
        alive.length === 1
          ? 'one has that room'
          : `${alive.length} have that room, the oldest first`,
      below: [
        ...alive
          .slice(0, MOST_SHOWN)
          .flatMap((one) => [asMechAliveText({ one, now })]),
        ...(over > 0
          ? [`and ${over} more, by rhx roles mech statistics --by skill`]
          : []),
      ],
    },
  ];
};
