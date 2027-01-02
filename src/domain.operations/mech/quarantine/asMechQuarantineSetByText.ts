import type { MechQuarantineOrder } from '@src/domain.objects/mech/MechQuarantineOrder';

import { asMechInvokerText } from './asMechInvokerText';

/**
 * .what = who quarantined it, and since when: a person or a clone by hand, or the strikes
 * .why = one that a person set is a choice, so each refusal says whose it is before it says how to lift it
 */
export const asMechQuarantineSetByText = (input: {
  order: Pick<MechQuarantineOrder, 'set' | 'grounds'>;
}): string => {
  const { set, grounds } = input.order;
  const who =
    'strikes' in grounds
      ? 'the roles mech quarantine'
      : `${asMechInvokerText(set)}, by hand`;
  return `${who}, since ${set.occurredAt}`;
};
