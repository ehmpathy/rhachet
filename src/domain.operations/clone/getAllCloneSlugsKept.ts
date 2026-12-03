import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';

import { getAllClonesOfRepo } from './getAllClonesOfRepo';

/**
 * .what = the slugs every clone of this repo carries, save the clones about to be reaped
 * .why = a brain auth holder is keyed by its ref alone (F34), so a slug a kept clone still wears
 *   is that clone's holder too; `clone prune` must never sweep it with the dead clone that once
 *   wore the same slug
 */
export const getAllCloneSlugsKept = (input: {
  repoPath: string;
  serialsReaped: string[];
}): string[] => {
  // the clones of the repo that stay
  const clonesKept = getAllClonesKept({
    clones: getAllClonesOfRepo({ repoPath: input.repoPath }),
    serialsReaped: input.serialsReaped,
  });

  // the slugs they wear
  return getAllSlugsOfClones({ clones: clonesKept });
};

/**
 * .what = the clones whose serial is not among those reaped
 * .why = only a clone that stays can still read a holder at its slug
 */
const getAllClonesKept = (input: {
  clones: CloneOndisk[];
  serialsReaped: string[];
}): CloneOndisk[] =>
  input.clones.filter((clone) => !input.serialsReaped.includes(clone.serial));

/**
 * .what = the slugs these clones wear; a clone with no slug wears none
 * .why = a holder is keyed by slug or serial, and only the slug can be shared across clones
 */
const getAllSlugsOfClones = (input: { clones: CloneOndisk[] }): string[] =>
  input.clones.flatMap((clone) => (clone.slug === null ? [] : [clone.slug]));
