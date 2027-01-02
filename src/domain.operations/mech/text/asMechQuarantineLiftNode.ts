import type { MechQuarantineReach } from '@src/domain.objects/mech/MechQuarantineOrder';

import { asMechQuarantineDelCall } from './asMechQuarantineDelCall';

/**
 * .what = the branch that says when and how to lift one quarantine
 * .why = a denial, a notice, a readout, and a sock's refusal each end with it, so it reads alike in each. its
 *   reason comes first in the words, since a lift with that still so undoes a choice, or strikes again
 *
 * .note = `unread`: its marker can't be read, so no one knows a reason to wait for
 */
export const asMechQuarantineLiftNode = (input: {
  reach: MechQuarantineReach;
  reason: 'known' | 'unread';
}): { text: string; below: [string] } => ({
  text:
    input.reason === 'known'
      ? 'once its reason is gone, lift it with'
      : 'lift it with',
  below: [asMechQuarantineDelCall(input)],
});
