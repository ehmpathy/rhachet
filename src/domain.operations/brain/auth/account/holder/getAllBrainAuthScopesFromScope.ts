import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';
import { getAllBrainAuthScopesNearestFirst } from '@src/domain.operations/brain/auth/account/holder/getAllBrainAuthScopesNearestFirst';
import { isBrainAuthScopeSame } from '@src/domain.operations/brain/auth/account/holder/isBrainAuthScopeSame';

/**
 * .what = the chain of scopes a spawn at this scope reads, from the scope itself outward
 * .why = `use` reads before and after as a clone at the scope would take them, not merely the
 *   scope's own holder; the walk is the nearest-first chain, cut at the scope
 * .note = a scope the chain does not hold (e.g. a tree outside this checkout) reads only itself
 */
export const getAllBrainAuthScopesFromScope = (input: {
  scope: BrainAuthScope;
  cwd: string;
}): BrainAuthScope[] => {
  const full = getAllBrainAuthScopesNearestFirst({
    cwd: input.cwd,
    cloneRefs:
      input.scope.kind === 'clone' && input.scope.ref ? [input.scope.ref] : [],
  });
  const index = full.findIndex((scope) =>
    isBrainAuthScopeSame({ a: scope, b: input.scope }),
  );
  return index >= 0 ? full.slice(index) : [input.scope];
};
