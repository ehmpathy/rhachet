import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

import { getAllBrainAuthScopesNearestFirst } from './getAllBrainAuthScopesNearestFirst';
import { getOneBrainAuthHolder } from './getOneBrainAuthHolder';

/**
 * .what = the scope a clone's next spawn reads its account from: the first scope along its chain
 *   that holds an account, or null when none does
 * .why = case=4, case=7 — `use` names only the live clones its move reaches, those whose nearest
 *   held scope is the one moved; a clone with a nearer holder, or a peer clone of another slug,
 *   keeps its account at its next spawn
 * .note = `cwd` is the checkout the clone runs in; its slug and serial are both clone refs a holder
 *   may sit at
 */
export const getOneBrainAuthScopeHeldNearestForClone = (input: {
  home: string;
  brain: string;
  cwd: string;
  clone: { serial: string; slug: string | null };
}): BrainAuthScope | null => {
  // the chain this clone's spawn walks, nearest first
  const chain = getAllBrainAuthScopesNearestFirst({
    cwd: input.cwd,
    cloneRefs: [input.clone.slug, input.clone.serial].filter(
      (ref): ref is string => ref !== null,
    ),
  });

  // the first scope along it that holds an account
  return chain.find((scope) => isScopeHeld({ ...input, scope })) ?? null;
};

/**
 * .what = whether a holder sits at this scope
 * .why = the walk asks it of each scope along the chain, nearest first
 */
const isScopeHeld = (input: {
  home: string;
  brain: string;
  scope: BrainAuthScope;
}): boolean =>
  getOneBrainAuthHolder({
    home: input.home,
    brain: input.brain,
    scope: input.scope,
  }) !== null;
