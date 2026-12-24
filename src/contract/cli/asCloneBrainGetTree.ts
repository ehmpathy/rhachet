import type { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';

/**
 * .what = render the stdout tree of `rhx clone brain get`
 * .why = rhachet cannot read the live model, so the choice is the one it last set, and
 *   an unpinned clone's choice reads `unrecorded`, never a guess
 */
export const asCloneBrainGetTree = (input: {
  addressShown: string;
  pin: CloneBrainPin | null;
}): string => {
  if (input.pin === null)
    return [
      `😶🧠 brain of ${input.addressShown}`,
      '   ├─ choice = unrecorded',
      '   └─ pin = none',
    ].join('\n');
  return [
    `😶🧠 brain of ${input.addressShown}`,
    `   ├─ choice = ${input.pin.choice}, as last set via rhx`,
    '   └─ pin',
    `      ├─ since = ${input.pin.since}`,
    `      └─ by = ${input.pin.by}`,
  ].join('\n');
};
