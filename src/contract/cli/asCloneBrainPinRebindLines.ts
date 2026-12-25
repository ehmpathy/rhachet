import type { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';
import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';

/**
 * .what = whether a rebind left a prior pin behind, which owes the owner a notice
 * .why = names the three facts the notice needs, so the render reads as one decision
 */
const isRebindNoticeOwed = (input: {
  isRebound: boolean;
  slug: string | null;
  pinPrior: CloneBrainPin | null;
}): input is { isRebound: true; slug: string; pinPrior: CloneBrainPin } =>
  input.isRebound && input.slug !== null && input.pinPrior !== null;

/**
 * .what = the stderr notice when a rebind leaves a prior pin behind; empty otherwise
 * .why = a rebound seat starts unpinned, so the next brain swap any caller sends can move
 *   it — the exact harm the pin exists to stop. a silent drop gives the owner no reason to
 *   re-pin, so the notice names the prior choice and hands over the re-pin command
 */
export const asCloneBrainPinRebindLines = (input: {
  isRebound: boolean;
  slug: string | null;
  serial: string;
  pinPrior: CloneBrainPin | null;
}): string[] => {
  // no notice unless the enroll rebound a slug whose prior serial was pinned
  if (!isRebindNoticeOwed(input)) return [];
  const address = asCloneAddressHuman({
    slug: input.slug,
    serial: input.serial,
  });
  return [
    `🟡 ${address} was pinned to '${input.pinPrior.choice}' on its prior serial; the rebound seat starts unpinned`,
    '   └─ 💡 tip',
    `      └─ re-pin it with \`rhx clone brain set '${input.pinPrior.choice}' --pin --clone ${address}\``,
  ];
};
