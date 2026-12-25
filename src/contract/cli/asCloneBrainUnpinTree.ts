import { asCloneBrainPinByHuman } from '@src/domain.operations/clone/brain/asCloneBrainPinByHuman';
import type { CloneBrainPinRecord } from '@src/domain.operations/clone/brain/getOneCloneBrainPinRecord';

/**
 * .what = the `by` lines of a lift: who lifted the pin, and a caution on a self-lift
 * .why = rhachet keeps no owner identity, so the lift cannot be refused to the pinned clone
 *   itself; it is named instead, so a lift by the seat a pin constrains is never silent
 * .note = a human channel, so a slugless lifter shows by its short serial
 */
const asLiftByLines = (input: {
  lift: { by: string; isSelf: boolean };
}): string[] => {
  const byLine = `   └─ by = ${asCloneBrainPinByHuman({ by: input.lift.by })}`;
  return input.lift.isSelf
    ? [
        byLine,
        '      └─ 🟡 the pinned clone lifted its own pin, so its next swap meets no pin',
      ]
    : [byLine];
};

/**
 * .what = render the stdout tree of `rhx clone brain unpin`
 * .why = an unpin on an unpinned clone is a no-op success, and says so; an unpin of a
 *   corrupt record says the record was cleared, since no choice could be read from it; a
 *   lift names who lifted it
 */
export const asCloneBrainUnpinTree = (input: {
  addressShown: string;
  pinPrior: CloneBrainPinRecord;
  lift: { by: string; isSelf: boolean };
}): string => {
  if (input.pinPrior.status === 'absent')
    return [
      `😶🧠 no pin on ${input.addressShown}`,
      '   └─ naught to lift',
    ].join('\n');
  if (input.pinPrior.status === 'corrupt')
    return [
      `😶🧠 pin lifted on ${input.addressShown}`,
      `   ├─ the record was corrupt, ${input.pinPrior.why}, and is cleared`,
      ...asLiftByLines({ lift: input.lift }),
    ].join('\n');
  return [
    `😶🧠 pin lifted on ${input.addressShown}`,
    `   ├─ choice = ${input.pinPrior.pin.choice}, unchanged`,
    ...asLiftByLines({ lift: input.lift }),
  ].join('\n');
};
