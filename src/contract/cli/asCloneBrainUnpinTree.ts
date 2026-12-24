import type { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';

/**
 * .what = render the stdout tree of `rhx clone brain unpin`
 * .why = an unpin on an unpinned clone is a no-op success, and says so
 */
export const asCloneBrainUnpinTree = (input: {
  addressShown: string;
  pinPrior: CloneBrainPin | null;
}): string => {
  if (input.pinPrior === null)
    return [
      `😶🧠 no pin on ${input.addressShown}`,
      '   └─ naught to lift',
    ].join('\n');
  return [
    `😶🧠 pin lifted on ${input.addressShown}`,
    `   └─ choice = ${input.pinPrior.choice}, unchanged`,
  ].join('\n');
};
