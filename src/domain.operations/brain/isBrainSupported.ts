import { ConstraintError } from 'helpful-errors';

import type { BrainSlug } from '@src/domain.objects/BrainSlug';

import { getSupportedBrainCommand } from './getSupportedBrainCommand';

/**
 * .what = whether rhachet supplies a brain by this slug
 * .why = a caller that only needs the yes/no reads it here, so `getSupportedBrainCommand` stays the
 *        one owner of the supported set, and its refusal stays the one an enroll prints
 */
export const isBrainSupported = (input: { brain: BrainSlug }): boolean => {
  try {
    getSupportedBrainCommand({ brain: input.brain });
    return true;
  } catch (error) {
    // an allowlist: only the refusal of an unsupported brain reads as false
    if (error instanceof ConstraintError) return false;
    throw error;
  }
};
