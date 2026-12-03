import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

/**
 * .what = how a scope reads to a human: `grove`, `repo <path>`, `tree <path>`, `clone @:<ref>`
 * .why = `set`, `get`, `use` and `del` each name scopes; one label keeps them alike
 */
export const asBrainAuthScopeLabel = (input: {
  scope: BrainAuthScope;
}): string => {
  if (input.scope.kind === 'grove') return 'grove';
  if (input.scope.kind === 'clone') return `clone @:${input.scope.ref ?? ''}`;
  return `${input.scope.kind} ${input.scope.ref ?? ''}`;
};
