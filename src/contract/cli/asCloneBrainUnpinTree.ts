import type { CloneBrainPinRecord } from '@src/domain.operations/clone/brain/getOneCloneBrainPinRecord';

/**
 * .what = render the stdout tree of `rhx clone brain unpin`
 * .why = an unpin on an unpinned clone is a no-op success, and says so; an unpin of a
 *   corrupt record says the record was cleared, since no choice could be read from it
 */
export const asCloneBrainUnpinTree = (input: {
  addressShown: string;
  pinPrior: CloneBrainPinRecord;
}): string => {
  if (input.pinPrior.status === 'absent')
    return [
      `😶🧠 no pin on ${input.addressShown}`,
      '   └─ naught to lift',
    ].join('\n');
  if (input.pinPrior.status === 'corrupt')
    return [
      `😶🧠 pin lifted on ${input.addressShown}`,
      `   └─ the record was corrupt, ${input.pinPrior.why}, and is cleared`,
    ].join('\n');
  return [
    `😶🧠 pin lifted on ${input.addressShown}`,
    `   └─ choice = ${input.pinPrior.pin.choice}, unchanged`,
  ].join('\n');
};
