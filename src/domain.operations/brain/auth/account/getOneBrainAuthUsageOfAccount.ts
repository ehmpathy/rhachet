import type { IsoTimeStamp } from 'iso-time';

import type { BrainAuthHolder } from '@src/domain.objects/BrainAuthHolder';
import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';
import { BrainAuthUsage } from '@src/domain.objects/BrainAuthUsage';
import { BrainAuthUsageScope } from '@src/domain.objects/BrainAuthUsageScope';
import { asBrainAuthUsageReadFromClaudeReply } from '@src/domain.operations/brain/auth/account/claude/asBrainAuthUsageReadFromClaudeReply';
import type { ContextBrainAuthAccount } from '@src/domain.operations/brain/auth/account/genContextBrainAuthAccount';
import { isBrainAuthScopeSame } from '@src/domain.operations/brain/auth/account/holder/isBrainAuthScopeSame';
import { getOneBrainAuthAccountRecord } from '@src/domain.operations/brain/auth/account/record/getOneBrainAuthAccountRecord';

/**
 * .what = the usage of one parked account, read with its year-long token as it is
 * .why = `get` (case=2, case=9): one usage-endpoint call per account; the token never rotates, so
 *   the read writes naught, and races naught
 * .note = the week a read answers is kept by `setBrainAuthAccountsWeekLast`, which the `get` action
 *   calls after the read, so a later read that fails still shows it, tagged stale (case=11 [t0])
 * .note = a row that was not read still names its scopes and its lapse, from the local files
 */
export const getOneBrainAuthUsageOfAccount = async (
  input: {
    owner: string | null;
    home: string;
    brain: string;
    email: string;
    holders: BrainAuthHolder[];
    orphans: { scope: BrainAuthScope; orphan: 'dead' | 'absent' }[];
    outrankers: string[];
    now: IsoTimeStamp;
  },
  context: Pick<ContextBrainAuthAccount, 'getSlotToken' | 'getUsageReply'>,
): Promise<BrainAuthUsage> => {
  // what the local files know of the account: its record and every scope that holds it
  const record = getOneBrainAuthAccountRecord({
    home: input.home,
    brain: input.brain,
    email: input.email,
  });
  const base = {
    email: input.email,
    account: record?.account ?? null,
    plan: record?.plan ?? null,
    scopes: asScopesOfEmail(input),
    tokenLapsesAt: record?.lapsesAt ?? null,
  };
  const unread = (row: {
    status: Exclude<BrainAuthUsage['status'], 'read'>;
    readHttpStatus: number | null;
    readFault: BrainAuthUsage['readFault'];
  }) =>
    new BrainAuthUsage({
      ...base,
      status: row.status,
      readHttpStatus: row.readHttpStatus,
      readFault: row.readFault,
      windows: [],
      gifts: [],
      sessionResetNow: false,
      weekStale: record?.weekLast ?? null,
    });

  // a lapsed token is known by its date, with no call
  if (record && record.lapsesAt <= input.now)
    return unread({ status: 'lapsed', readHttpStatus: null, readFault: null });

  // open the parked token
  const slot = await context.getSlotToken({
    owner: input.owner,
    email: input.email,
  });
  if (slot.status === 'absent')
    return unread({ status: 'absent', readHttpStatus: null, readFault: null });
  if (slot.status !== 'granted')
    return unread({ status: 'locked', readHttpStatus: null, readFault: null });

  // read the usage, and name a refusal by what it means for this token
  const reply = await context.getUsageReply({ accessToken: slot.token });
  if (reply.status === 'dead')
    return unread({
      status: 'revoked',
      readHttpStatus: reply.httpStatus,
      readFault: null,
    });
  if (reply.status !== 'ok')
    return unread({
      status: reply.status,
      readHttpStatus: reply.httpStatus,
      readFault: reply.fault,
    });
  const read = asBrainAuthUsageReadFromClaudeReply({ reply: reply.reply });
  return new BrainAuthUsage({
    ...base,
    status: 'read',
    readHttpStatus: reply.httpStatus,
    readFault: null,
    ...read,
    weekStale: null,
  });
};

/**
 * .what = every scope that holds this account, with the env key that outranks the grove, if any,
 *   and the mark of a copy no spawn will read again
 * .why = case=2 [t2] — the grove is the one scope whose env this read shares, so only it is
 *   marked outranked; case=13 — a dead clone's or a gone checkout's copy reads as stale
 */
const asScopesOfEmail = (input: {
  email: string;
  holders: BrainAuthHolder[];
  orphans: { scope: BrainAuthScope; orphan: 'dead' | 'absent' }[];
  outrankers: string[];
}): BrainAuthUsageScope[] =>
  input.holders
    .filter((holder) => holder.email === input.email)
    .map(
      (holder) =>
        new BrainAuthUsageScope({
          scope: holder.scope,
          outrankedBy:
            holder.scope.kind === 'grove'
              ? (input.outrankers[0] ?? null)
              : null,
          orphan:
            input.orphans.find((found) =>
              isBrainAuthScopeSame({ a: found.scope, b: holder.scope }),
            )?.orphan ?? null,
        }),
    );
