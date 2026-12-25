import type { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';

/**
 * .what = whether a pin refuses a `set`
 * .why = a set without `--pin` is a swap like any other, so a pinned seat refuses it;
 *   a set with `--pin` is the owner's move of the pin itself
 *
 * .note = a type guard, so the caller reads the refused pin with no null check of its own
 */
export const isCloneBrainSetRefusedByPin = (input: {
  pinFlag: boolean;
  pinPrior: CloneBrainPin | null;
}): input is { pinFlag: false; pinPrior: CloneBrainPin } =>
  !input.pinFlag && input.pinPrior !== null;
