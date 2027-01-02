import { asDurationInWords } from 'iso-time';

import type { MechQuarantineOrder } from '@src/domain.objects/mech/MechQuarantineOrder';
import { asMechBudgetStrikeWindow } from '@src/domain.operations/mech/strike/asMechBudgetStrikeWindow';
import { asCountText } from '@src/utils/asCountText';

/**
 * .what = why a quarantine is there, on one line: what whoever set it said, or how many strikes in how long
 * .why = each message that gives the reason gives the same one
 */
export const asMechQuarantineReasonText = (input: {
  grounds: MechQuarantineOrder['grounds'];
  trigg: string;
}): string => {
  const { grounds } = input;
  if ('reason' in grounds) return grounds.reason;
  const window = asDurationInWords(asMechBudgetStrikeWindow(input));
  return `${asCountText({ count: grounds.strikes.length, of: 'strike' })} in ${window}`;
};
