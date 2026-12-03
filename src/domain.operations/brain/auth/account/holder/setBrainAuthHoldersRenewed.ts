import { BrainAuthHolder } from '@src/domain.objects/BrainAuthHolder';
import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

import { getAllBrainAuthHoldersOfEmail } from './getAllBrainAuthHoldersOfEmail';
import { getOneBrainAuthHolder } from './getOneBrainAuthHolder';
import { setBrainAuthHolder } from './setBrainAuthHolder';
import { withBrainAuthHolderMutex } from './withBrainAuthHolderMutex';

/**
 * .what = rewrite every holder of an account with its new token
 * .why = case=1 [t1] — a renewed account must not leave its scopes on the old token
 * .note = each holder is re-read under its own lock and rewritten only while it still carries this
 *   account, so a `use` that moved the scope since the list was read is never undone (r7)
 * .note = returns the scopes rewritten, for the caller to report
 */
export const setBrainAuthHoldersRenewed = async (input: {
  home: string;
  brain: string;
  email: string;
  token: string;
}): Promise<BrainAuthScope[]> => {
  // the scopes that carried the account when the renew began
  const scopes = asScopesOfHolders({
    holders: getAllBrainAuthHoldersOfEmail(input),
  });

  // rewrite each under its own lock; the locks are per scope, so they never wait on each other
  const renewed = await Promise.all(
    scopes.map((scope) => setOneHolderRenewed({ ...input, scope })),
  );
  return asScopesRenewed({ renewed });
};

/**
 * .what = the scope each holder sits at
 */
const asScopesOfHolders = (input: {
  holders: BrainAuthHolder[];
}): BrainAuthScope[] => input.holders.map((holder) => holder.scope);

/**
 * .what = the scopes a renew rewrote; a scope another `use` won meanwhile is left out
 */
const asScopesRenewed = (input: {
  renewed: (BrainAuthScope | null)[];
}): BrainAuthScope[] =>
  input.renewed.filter((scope): scope is BrainAuthScope => scope !== null);

/**
 * .what = rewrite one scope's holder with the new token, if it still carries the account
 * .why = the re-read under the lock is what keeps a `use` that won the scope meanwhile
 */
const setOneHolderRenewed = (input: {
  home: string;
  brain: string;
  email: string;
  token: string;
  scope: BrainAuthScope;
}): Promise<BrainAuthScope | null> =>
  withBrainAuthHolderMutex(input, async () => {
    const holder = getOneBrainAuthHolder(input);
    if (!holder || holder.email !== input.email) return null;
    setBrainAuthHolder({
      home: input.home,
      brain: input.brain,
      holder: new BrainAuthHolder({ ...holder, token: input.token }),
    });
    return holder.scope;
  });
