import type { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';

/**
 * .what = how a `set` changes the pin
 * .why = the outcomes that name a prior pin carry it, so a reader can never print an absent one
 */
export type CloneBrainSetPinOutcome =
  | { outcome: 'none' }
  | { outcome: 'held' }
  | { outcome: 'unchanged'; prior: CloneBrainPin }
  | { outcome: 'moved'; prior: CloneBrainPin };

/**
 * .what = how a `set` changes the pin, from the prior pin and whether `--pin` was passed
 * .why = four outcomes, one owner; the set reads as narrative over the named outcome
 */
export const asCloneBrainPinOutcome = (input: {
  pinFlag: boolean;
  pinPrior: CloneBrainPin | null;
  choice: string;
}): CloneBrainSetPinOutcome => {
  // no --pin leaves the pin alone; a pinned seat was refused before this point
  if (!input.pinFlag) return { outcome: 'none' };

  // --pin on an unpinned seat writes the first pin
  if (input.pinPrior === null) return { outcome: 'held' };

  // --pin to the same choice keeps the prior pin, so its `since` and `by` stay true
  if (input.pinPrior.choice === input.choice)
    return { outcome: 'unchanged', prior: input.pinPrior };

  // --pin to another choice moves the pin
  return { outcome: 'moved', prior: input.pinPrior };
};
