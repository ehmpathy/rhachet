import type { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';
import { asCloneBrainPinByHuman } from '@src/domain.operations/clone/brain/asCloneBrainPinByHuman';

/**
 * .what = render the stdout tree of `rhx clone brain get`
 * .why = rhachet cannot read the live brain choice, so the choice is the one it last set,
 *   and an unpinned clone's choice reads `unrecorded`, never a guess
 *
 * .note = a human channel, so the pin's author shows a slugless clone by its short serial
 */
export const asCloneBrainGetTree = (input: {
  addressShown: string;
  pin: CloneBrainPin | null;
}): string => {
  if (input.pin === null)
    return [
      `😶🧠 brain of ${input.addressShown}`,
      // only a pin records the choice, so a set with no --pin still reads unrecorded here
      '   ├─ choice = unrecorded, since only a pin records it',
      '   └─ pin = none',
    ].join('\n');
  return [
    `😶🧠 brain of ${input.addressShown}`,
    `   ├─ choice = ${input.pin.choice}, as last set via rhx`,
    '   └─ pin',
    `      ├─ since = ${input.pin.since}`,
    `      └─ by = ${asCloneBrainPinByHuman({ by: input.pin.by })}`,
  ].join('\n');
};
