import type { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';

/**
 * .what = the stderr notice when a rebind leaves a prior pin behind; empty otherwise
 * .why = a rebound seat starts unpinned, so the next route swap can move it — the exact
 *   harm the pin exists to stop. a silent drop gives the owner no reason to re-pin, so
 *   the notice names the prior choice and hands over the re-pin command, filled in
 *
 * .note = no notice unless the enroll rebound a slug whose prior serial was pinned
 */
export const asCloneBrainPinRebindLines = (input: {
  isRebound: boolean;
  slug: string | null;
  pinPrior: CloneBrainPin | null;
}): string[] => {
  if (!input.isRebound || input.slug === null || input.pinPrior === null)
    return [];
  return [
    `🟡 @:${input.slug} was pinned to '${input.pinPrior.choice}' on its prior serial; the rebound seat starts unpinned`,
    '   └─ re-pin it',
    `      └─ rhx clone brain set '${input.pinPrior.choice}' --pin --clone @:${input.slug}`,
  ];
};
