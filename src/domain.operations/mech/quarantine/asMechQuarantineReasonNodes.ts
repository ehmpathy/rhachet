import { asDurationInWords } from 'iso-time';

import { asMechBudgetStrikeWindow } from '@src/domain.operations/mech/strike/asMechBudgetStrikeWindow';
import { asMechStrikeText } from '@src/domain.operations/mech/strike/asMechStrikeText';
import { asCountText } from '@src/utils/asCountText';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

import { asMechInvokerText } from './asMechInvokerText';
import type { MechQuarantineNamed } from './getAllMechQuarantinesSeen';

/**
 * .what = the lines that say why a quarantine is there: who chose it and for what, or its strikes
 * .why = a notice says them first, and the readout after its date. each takes them from here, so neither has to
 *   find them by the words they print
 */
export const asMechQuarantineReasonNodes = (input: {
  seen: MechQuarantineNamed;
}): TreeNode[] => {
  const { order, reach, marker } = input.seen;
  if (!order) return [`marker = ${marker}`];
  if ('reason' in order.grounds)
    return [
      `reason = ${order.grounds.reason}`,
      `set by = ${asMechInvokerText(order.set)}, by hand`,
    ];
  const { strikes } = order.grounds;
  const window = asDurationInWords(
    asMechBudgetStrikeWindow({ trigg: order.trigg ?? reach.trigg ?? 'call' }),
  );
  return [
    {
      text: `reason = ${asCountText({ count: strikes.length, of: 'strike' })} in ${window}`,
      below: strikes.flatMap((strike) => [
        `${strike.occurredAt} · ${asMechStrikeText({ strike })}`,
      ]),
    },
  ];
};
