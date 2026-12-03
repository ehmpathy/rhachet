import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { asIsoTimeStamp } from 'iso-time';

import type { BrainAuthAccount } from '@src/domain.objects/BrainAuthAccount';
import { asClaudeUsageDriftFault } from '@src/domain.operations/brain/auth/account/claude/asClaudeUsageDriftFault';
import { asClaudeUsageReplyDrift } from '@src/domain.operations/brain/auth/account/claude/asClaudeUsageReplyDrift';
import type { ClaudeTokenMinted } from '@src/domain.operations/brain/auth/account/claude/getOneClaudeTokenMinted';
import type { ContextBrainAuthAccount } from '@src/domain.operations/brain/auth/account/genContextBrainAuthAccount';

/**
 * .what = an in-memory keyrack and a fake claude provider, as a brain auth account context
 * .why = the `set`, `get`, `use` and `del` ops run whole over a temp home with no real seat; the
 *   order of writes is the real code's, and the fakes keep score
 * .note = a token never rotates (S9): it reads its account until the case revokes it
 * .note = the next mint is approved as the account `approveAs` names, or ends as `mintOutcome` says
 * .note = tokens are plain labels (`token.<email>.<n>`), never a real key shape
 * .note = the maps below are the fakes' own record, so each write to them is deliberate mutation
 */
export const genMockedContextBrainAuthAccount = (input: {
  accounts: BrainAuthAccount[];
  options?: {
    usageRateLimited?: string[];
    usageLacksScope?: string[];
    usageReplies?: Record<string, unknown>;
    plan?: string | null;
    lapsesAt?: string;
    slotLocked?: string[]; // emails whose parked token the keyrack holds but will not open
    slotEmptied?: string[]; // emails the keyrack still lists, whose token it no longer holds
    keyrackAbsent?: boolean; // the owner has no keyrack at all
    slotWriteFaults?: boolean | 'constraint'; // the keyrack write throws, after the mint; `constraint` = a caller-fix refusal
    profileFaults?: boolean; // the profile read with a fresh token fails as a server fault
  };
}): {
  context: ContextBrainAuthAccount;
  keyrack: Map<string, string>;
  provider: {
    issueToken: (input: { email: string; account?: BrainAuthAccount }) => string;
    revoke: (input: { token: string }) => void;
    mints: string[];
    usageReads: string[];
  };
  approveAs: (input: { email: string; account?: BrainAuthAccount }) => void;
  setMintOutcome: (input: {
    outcome: Exclude<ClaudeTokenMinted, { status: 'ok' }>;
  }) => void;
} => {
  const accountByEmail = new Map(
    input.accounts.map((account) => [account.email, account]),
  );
  const keyrack = new Map<string, string>();
  const tokenLive = new Map<string, BrainAuthAccount>(); // token → the account it opens
  const issued = { count: 0 };
  const mints: string[] = [];
  const usageReads: string[] = [];
  const next: {
    approveAs: { email: string; account?: BrainAuthAccount } | null;
    outcome: Exclude<ClaudeTokenMinted, { status: 'ok' }> | null;
  } = { approveAs: null, outcome: null };

  // issue a token for an account; the provider's side of a mint
  const issueToken = (args: { email: string; account?: BrainAuthAccount }) => {
    const account = args.account ?? accountByEmail.get(args.email);
    if (!account)
      throw new ConstraintError(`no sample account for ${args.email}`, {
        hint: 'pass the account in `accounts`, or as `account` on the approval',
      });
    issued.count += 1; // deliberate mutation: the fake provider's serial
    const token = `token.${args.email}.${issued.count}`;
    tokenLive.set(token, account); // deliberate mutation: the fake provider's record
    return token;
  };

  const context: ContextBrainAuthAccount = {
    getSlotToken: async ({ email }) => {
      if (input.options?.slotLocked?.includes(email))
        return { status: 'locked', fix: null };
      if (input.options?.slotEmptied?.includes(email))
        return { status: 'absent', fix: null };
      const token = keyrack.get(email);
      return token
        ? { status: 'granted', token }
        : { status: 'absent', fix: null };
    },
    setSlotToken: async ({ email, token }) => {
      if (input.options?.slotWriteFaults === 'constraint')
        throw new ConstraintError('the fake keyrack refused the write');
      if (input.options?.slotWriteFaults)
        throw new MalfunctionError('the fake keyrack write faulted');
      keyrack.set(email, token); // deliberate mutation: the fake keyrack's store
    },
    delSlotToken: async ({ email }) => {
      keyrack.delete(email); // deliberate mutation: the fake keyrack's store
    },
    getSlotEmails: async () =>
      input.options?.keyrackAbsent ? null : [...keyrack.keys()].sort(),
    assertSlotWritable: async () => {
      // the in-memory keyrack always holds a manifest; an absent one is proven over the real keyrack
    },
    mintToken: async () => {
      if (next.outcome) return next.outcome;
      if (!next.approveAs) return { status: 'closed' };
      const token = issueToken(next.approveAs);
      mints.push(next.approveAs.email); // deliberate mutation: the fake provider's record of each mint
      return {
        status: 'ok',
        token,
        lapsesAt: asIsoTimeStamp(
          input.options?.lapsesAt ?? '2027-11-23T00:00:00.000Z',
        ),
        scopes: ['user:inference', 'user:profile'],
      };
    },
    getProfile: async ({ accessToken }) => {
      if (input.options?.profileFaults) return { status: 'unreadable' };
      const account = tokenLive.get(accessToken);
      if (!account) return { status: 'dead' };
      return { status: 'ok', account, plan: input.options?.plan ?? 'claude_max' };
    },
    getUsageReply: async ({ accessToken }) => {
      const account = tokenLive.get(accessToken);
      if (!account) return { status: 'dead', httpStatus: 401, fault: null };
      usageReads.push(account.email); // deliberate mutation: the fake provider's record of each read
      if (input.options?.usageRateLimited?.includes(account.email))
        return { status: 'rate-limited', httpStatus: 429, fault: null };
      if (input.options?.usageLacksScope?.includes(account.email))
        return { status: 'lacks-scope', httpStatus: 403, fault: null }; // a token minted with no user:profile reads 403
      const reply = input.options?.usageReplies?.[account.email] ?? {
        five_hour: null,
        seven_day: { utilization: 40, resets_at: null },
      };

      // the real reader reads a drifted reply as unreadable, and names the drift; so does the fake
      const drift = asClaudeUsageReplyDrift({ reply });
      if (drift)
        return {
          status: 'unreadable',
          httpStatus: 200,
          fault: asClaudeUsageDriftFault({ drift }),
        };
      return { status: 'ok', httpStatus: 200, reply };
    },
  };

  return {
    context,
    keyrack,
    provider: {
      issueToken,
      revoke: ({ token }) => {
        tokenLive.delete(token); // deliberate mutation: the provider revokes the token
      },
      mints,
      usageReads,
    },
    approveAs: (args) => {
      next.approveAs = args; // deliberate mutation: the human's next approval
      next.outcome = null; // deliberate mutation
    },
    setMintOutcome: ({ outcome }) => {
      next.outcome = outcome; // deliberate mutation: the next mint's end
    },
  };
};
