import { DomainLiteral } from 'domain-objects';

import { BrainAuthScope } from './BrainAuthScope';

/**
 * .what = one scope that holds an account, and the env credential that outranks it, if any
 * .why = case=2 — each row names every scope that holds it; a grove outranked by the caller's env
 *   credential is marked, so the pool skips it as the seat in use
 */
export interface BrainAuthUsageScope {
  /**
   * .what = the scope whose holder holds the account
   */
  scope: BrainAuthScope;

  /**
   * .what = the env key a clone of this env would spend instead, or null
   * .note = only the grove is ever marked: a nearer scope belongs to a clone, tree, or repo whose
   *   env this read cannot see
   */
  outrankedBy: string | null;

  /**
   * .what = why no spawn will read this copy again, or null while it is in use
   * .note
   *   - dead   = a clone holder whose clone, in this repo, is dead (case=13)
   *   - absent = a tree or repo holder whose checkout is gone
   */
  orphan: 'dead' | 'absent' | null;
}

export class BrainAuthUsageScope
  extends DomainLiteral<BrainAuthUsageScope>
  implements BrainAuthUsageScope
{
  public static nested = { scope: BrainAuthScope };
}
