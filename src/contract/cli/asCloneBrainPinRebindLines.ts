import type { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';

/**
 * .what = the stderr notice when a rebind leaves a prior pin behind
 * .why = a rebound seat starts unpinned, so the next route swap can move it — the exact
 *   harm the pin exists to stop. a silent drop gives the owner no reason to re-pin, so
 *   the notice names the prior choice and hands over the re-pin command, filled in
 */
export const asCloneBrainPinRebindLines = (input: {
  slug: string;
  pinPrior: CloneBrainPin;
}): string[] => [
  `🟡 @:${input.slug} was pinned to '${input.pinPrior.choice}' on its prior serial; the rebound seat starts unpinned`,
  '   └─ re-pin it',
  `      └─ rhx clone brain set '${input.pinPrior.choice}' --pin --clone @:${input.slug}`,
];
