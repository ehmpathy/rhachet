import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';
import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';

import { getOneBrainAuthScopeHeldNearestForClone } from './getOneBrainAuthScopeHeldNearestForClone';
import { isBrainAuthScopeSame } from './isBrainAuthScopeSame';

/**
 * .what = the clones, among those given, whose next spawn reads its account from this scope
 * .why = case=4, case=7 — `use` names only the live clones its move reaches; a clone with a nearer
 *   holder, or a peer clone of another slug, keeps its account
 * .note = each clone's chain is walked from its own checkout, the one it spawns in
 */
export const getAllClonesReachedByBrainAuthScope = (input: {
  home: string;
  brain: string;
  clones: CloneOndisk[];
  scope: BrainAuthScope;
}): CloneOndisk[] =>
  input.clones.filter((clone) => isScopeNearestForClone({ ...input, clone }));

/**
 * .what = whether this scope is the nearest one that holds an account for this clone
 * .why = the reach test of one clone, apart from the walk over many
 */
const isScopeNearestForClone = (input: {
  home: string;
  brain: string;
  clone: CloneOndisk;
  scope: BrainAuthScope;
}): boolean => {
  const nearest = getOneBrainAuthScopeHeldNearestForClone({
    home: input.home,
    brain: input.brain,
    cwd: input.clone.actor.repoPath,
    clone: input.clone,
  });
  return !!nearest && isBrainAuthScopeSame({ a: nearest, b: input.scope });
};
