import type { MechQuarantineOrder } from '@src/domain.objects/mech/MechQuarantineOrder';
import { asMechStrikeText } from '@src/domain.operations/mech/strike/asMechStrikeText';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

import { asMechQuarantineReasonText } from './asMechQuarantineReasonText';

/**
 * .what = the branch that says why a quarantine is there, with each strike below it where strikes set it
 */
export const asMechQuarantineReasonNode = (input: {
  grounds: MechQuarantineOrder['grounds'];
  trigg: string;
}): TreeNode => {
  const { grounds } = input;
  const text = `reason = ${asMechQuarantineReasonText(input)}`;
  if ('reason' in grounds) return text;
  return {
    text,
    below: grounds.strikes.flatMap((strike) => [
      `${strike.occurredAt} · ${asMechStrikeText({ strike })}`,
    ]),
  };
};
