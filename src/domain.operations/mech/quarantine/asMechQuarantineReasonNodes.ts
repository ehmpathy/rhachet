import type { TreeNode } from '@src/utils/asTreeNodeLines';

import { asMechInvokerText } from './asMechInvokerText';
import { asMechQuarantineReasonNode } from './asMechQuarantineReasonNode';
import type { MechQuarantineNamed } from './getAllMechQuarantinesSeen';

/**
 * .what = the lines that say why a quarantine is there: who chose it and for what, or its strikes
 */
export const asMechQuarantineReasonNodes = (input: {
  seen: MechQuarantineNamed;
}): TreeNode[] => {
  const { order, reach, marker } = input.seen;
  if (!order) return [`marker = ${marker}`];
  const { grounds } = order;
  const trigg = order.trigg ?? reach.trigg ?? 'call';
  return [
    asMechQuarantineReasonNode({ grounds, trigg }),
    ...('reason' in grounds
      ? [`quarantined by = ${asMechInvokerText(order.set)}, by hand`]
      : []),
  ];
};
