import type { MechQuarantineSnooze } from '@src/domain.objects/mech/MechQuarantineSnooze';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

import { asMechInvokerText } from './asMechInvokerText';

/**
 * .what = till when a reminder is quiet, by whom, and why
 * .why = whoever sets a snooze, and whoever lists the quarantines, reads the same words of it
 */
export const asMechQuarantineSnoozeNodes = (input: {
  snooze: MechQuarantineSnooze;
}): TreeNode[] => [
  {
    text: `snoozed till ${input.snooze.range.until}, by ${asMechInvokerText(input.snooze)}`,
    below: [`reason = ${input.snooze.reason}`],
  },
];
