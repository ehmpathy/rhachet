import type { BrainAuthHolder } from '@src/domain.objects/BrainAuthHolder';
import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

import { getOneBrainAuthHolder } from './getOneBrainAuthHolder';

/**
 * .what = the first holder along a chain of scopes, nearest first, or null when none holds one
 * .why = a spawn takes the nearest holder; `use` names the account a scope reads before and after
 */
export const getOneBrainAuthHolderNearest = (input: {
  home: string;
  brain: string;
  scopes: BrainAuthScope[];
}): BrainAuthHolder | null => {
  const [scope, ...scopesRest] = input.scopes;
  if (!scope) return null;
  const holder = getOneBrainAuthHolder({
    home: input.home,
    brain: input.brain,
    scope,
  });
  if (holder) return holder;
  return getOneBrainAuthHolderNearest({ ...input, scopes: scopesRest });
};
