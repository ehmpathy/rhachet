import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';

import { getAllClonesGroupedByActor } from './getAllClonesGroupedByActor';

/**
 * .what = every clone of this repo, across all its actors, as one list
 * .why = a reach check, a holder sweep, or a slug lookup is per clone; the actor that owns it does
 *   not matter to them
 */
export const getAllClonesOfRepo = (input: {
  repoPath: string;
}): CloneOndisk[] =>
  getAllClonesGroupedByActor({ repoPath: input.repoPath }).flatMap(
    (group) => group.clones,
  );
