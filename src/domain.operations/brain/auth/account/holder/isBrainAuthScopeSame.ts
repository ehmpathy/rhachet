import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

/**
 * .what = whether two scopes name the same holder: same kind, same ref
 * .why = a scope is a value; `use` walks a chain for one, `get` and `del` match a mark to a holder
 */
export const isBrainAuthScopeSame = (input: {
  a: BrainAuthScope;
  b: BrainAuthScope;
}): boolean => input.a.kind === input.b.kind && input.a.ref === input.b.ref;
