import { DomainLiteral } from 'domain-objects';

import { BrainAuthScope } from './BrainAuthScope';

/**
 * .what = an account put to use at a scope: a copy of its year-long token, keyed by the scope
 * .why = a spawn sets `CLAUDE_CODE_OAUTH_TOKEN` from the nearest holder; `use` writes one and
 *   proves the move by a read of it
 * .note = the token never rotates (S9), so one account may sit at many holders at once
 * .note = 🟡 carries a secret: never render or log a holder whole; render its scope and email
 */
export interface BrainAuthHolder {
  scope: BrainAuthScope;
  email: string;
  token: string;
}

export class BrainAuthHolder
  extends DomainLiteral<BrainAuthHolder>
  implements BrainAuthHolder
{
  public static nested = { scope: BrainAuthScope };
}
