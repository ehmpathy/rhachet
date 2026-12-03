import type { BrainAuthHolder } from '@src/domain.objects/BrainAuthHolder';
import { getOneBrainAuthAccountRecord } from '@src/domain.operations/brain/auth/account/record/getOneBrainAuthAccountRecord';
import type { BrainAuthScopeRead } from '@src/domain.operations/brain/auth/account/setBrainAuthAccountInUse';

/**
 * .what = a holder read as the account it names, with the org its record holds
 * .why = `use` compares before and after by email and org, and a holder file carries only the email
 * .note = null where no holder sits on the chain; the org is null where the record is absent
 */
export const getOneBrainAuthScopeRead = (input: {
  holder: BrainAuthHolder | null;
  home: string;
  brain: string;
}): BrainAuthScopeRead | null => {
  if (!input.holder) return null;
  const record = getOneBrainAuthAccountRecord({
    home: input.home,
    brain: input.brain,
    email: input.holder.email,
  });
  return {
    email: input.holder.email,
    orgId: record?.account.orgId ?? null,
    via: input.holder.scope,
  };
};
