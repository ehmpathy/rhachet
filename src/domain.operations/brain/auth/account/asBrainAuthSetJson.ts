import type { IsoTimeStamp } from 'iso-time';

import type { BrainAuthAccount } from '@src/domain.objects/BrainAuthAccount';
import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

/**
 * .what = the json envelope of `rhx brains auth set --output json`
 * .why = a caller that parses the set reads one named shape, snapped in one place, as `use` does
 * .note = never holds a token: the token lives in the keyrack and the holders alone
 */
export const asBrainAuthSetJson = (input: {
  account: BrainAuthAccount;
  plan: string | null;
  lapsesAt: IsoTimeStamp;
  outcome: 'stored' | 'renewed';
  scopesRenewed: BrainAuthScope[];
  owner: string | null;
  key: string;
  brainCliFound: boolean;
}): {
  account: BrainAuthAccount;
  plan: string | null;
  tokenLapsesAt: IsoTimeStamp;
  outcome: 'stored' | 'renewed';
  scopesRenewed: BrainAuthScope[];
  owner: string | null;
  key: string;
  brainCliFound: boolean;
} => ({
  account: input.account,
  plan: input.plan,
  tokenLapsesAt: input.lapsesAt,
  outcome: input.outcome,
  scopesRenewed: input.scopesRenewed,
  owner: input.owner,
  key: input.key,
  brainCliFound: input.brainCliFound,
});
