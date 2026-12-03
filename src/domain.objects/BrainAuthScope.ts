import { DomainLiteral } from 'domain-objects';

/**
 * .what = where an account is put to use: the box, one repo, one checkout, or one clone
 * .why = `use --scope grove|repo|tree|@:<slug>` names one, `get` shows each account's, and a spawn
 *   looks them up nearest first: clone → tree → repo → grove
 */
export interface BrainAuthScope {
  /**
   * .what = which scope
   */
  kind: 'grove' | 'repo' | 'tree' | 'clone';

  /**
   * .what = what the scope is keyed by
   * .note
   *   - grove = null (one per box)
   *   - repo  = the repo's main checkout path, shared by every worktree of it (F29)
   *   - tree  = the checkout's root path
   *   - clone = the clone's slug or serial, as `@:<ref>` named it
   */
  ref: string | null;
}

export class BrainAuthScope
  extends DomainLiteral<BrainAuthScope>
  implements BrainAuthScope {}
