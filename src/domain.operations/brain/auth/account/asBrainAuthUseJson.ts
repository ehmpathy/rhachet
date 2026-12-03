import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';
import type { BrainAuthScopeRead } from '@src/domain.operations/brain/auth/account/setBrainAuthAccountInUse';

/**
 * .what = the json envelope of `rhx brains auth use --output json`
 * .why = the pool rotation (#575) parses this shape, so it is named and snapped in one place
 * .note = `landed: true` only ever appears: a use that did not land throws, and never prints
 * .note = live clones are named only for a move: an `unchanged` use moved naught (case=10 [t3])
 * .note = `warns` names a near lapse or a capped week on the target; empty when there is none
 */
export const asBrainAuthUseJson = (input: {
  outcome: 'landed' | 'unchanged';
  scope: BrainAuthScope;
  before: BrainAuthScopeRead | null;
  after: BrainAuthScopeRead;
  owner: string | null;
  clonesLive: string[];
  warns: string[];
}): {
  scope: BrainAuthScope;
  owner: string | null;
  outcome: 'landed' | 'unchanged';
  before: BrainAuthScopeRead | null;
  after: BrainAuthScopeRead;
  landed: true;
  clonesLive: string[];
  warns: string[];
} => ({
  scope: input.scope,
  owner: input.owner,
  outcome: input.outcome,
  before: input.before,
  after: input.after,
  landed: true,
  clonesLive: input.outcome === 'landed' ? input.clonesLive : [],
  warns: input.warns,
});
