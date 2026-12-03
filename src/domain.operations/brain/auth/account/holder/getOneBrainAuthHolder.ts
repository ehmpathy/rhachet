import type { BrainAuthHolder } from '@src/domain.objects/BrainAuthHolder';
import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

import { getOneBrainAuthHolderAtPath } from './getOneBrainAuthHolderAtPath';
import { getOneBrainAuthHolderPath } from './getOneBrainAuthHolderPath';

/**
 * .what = the holder at one scope, or null when that scope holds no account
 * .why = `use` reads it before and after a write to prove the move; the spawn reads it for its token
 */
export const getOneBrainAuthHolder = (input: {
  home: string;
  brain: string;
  scope: BrainAuthScope;
}): BrainAuthHolder | null =>
  getOneBrainAuthHolderAtPath({ path: getOneBrainAuthHolderPath(input) });
