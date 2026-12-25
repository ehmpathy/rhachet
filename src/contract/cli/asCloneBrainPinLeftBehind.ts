import type { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';

/**
 * .what = the pin a rebind left on the slug's prior serial, for the enroll json handoff
 * .why = a rebound seat starts unpinned; the stderr notice tells a human, and this field
 *   tells a supervisor that reads only the handoff, so it can re-pin before the next swap
 *
 * .note = null unless the enroll rebound a slug whose prior seat was pinned
 */
export const asCloneBrainPinLeftBehind = (input: {
  isRebound: boolean;
  pinPrior: CloneBrainPin | null;
}): { choice: string } | null => {
  // a fresh seat, or a rebind of an unpinned one, leaves no pin behind
  if (!input.isRebound || input.pinPrior === null) return null;
  return { choice: input.pinPrior.choice };
};
