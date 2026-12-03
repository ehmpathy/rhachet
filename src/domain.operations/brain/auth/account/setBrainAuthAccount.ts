import { ConstraintError, MalfunctionError } from 'helpful-errors';
import type { IsoTimeStamp } from 'iso-time';

import type { BrainAuthAccount } from '@src/domain.objects/BrainAuthAccount';
import { BrainAuthAccountRecord } from '@src/domain.objects/BrainAuthAccountRecord';
import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';
import type { ClaudeTokenMinted } from '@src/domain.operations/brain/auth/account/claude/getOneClaudeTokenMinted';
import {
  type ContextBrainAuthAccount,
  genContextBrainAuthAccount,
} from '@src/domain.operations/brain/auth/account/genContextBrainAuthAccount';
import { setBrainAuthHoldersRenewed } from '@src/domain.operations/brain/auth/account/holder/setBrainAuthHoldersRenewed';
import { getOneBrainAuthAccountRecord } from '@src/domain.operations/brain/auth/account/record/getOneBrainAuthAccountRecord';
import { setBrainAuthAccountRecordMutated } from '@src/domain.operations/brain/auth/account/record/setBrainAuthAccountRecordMutated';

import { types } from 'node:util';

/**
 * .what = mint a year-long token for an account, prove whose it is, and park it in the keyrack
 * .why = case=1 — `brains auth set` adds or renews an account with one browser approval, no
 *   `/login`, and no token ever printed
 * .note = identity comes from a profile read with the new token, never a record on disk: the stock
 *   mint's record named another account (spike). a token for any account but `--account` is refused
 *   before aught is parked
 * .note = a renewal rewrites every holder of the account with the new token, so each scope takes it
 *   at its next spawn (case=1 [t1])
 * .note = the caller must first assert a human is present (`assertBrainAuthLoginHasHuman`)
 */
export const setBrainAuthAccount = async (
  input: { owner: string | null; email: string; home: string },
  context: ContextBrainAuthAccount = genContextBrainAuthAccount(),
): Promise<{
  account: BrainAuthAccount;
  plan: string | null;
  lapsesAt: IsoTimeStamp;
  outcome: 'stored' | 'renewed';
  scopesRenewed: BrainAuthScope[];
}> => {
  // a token with nowhere to be parked is lost; refuse before the human spends an approval
  await context.assertSlotWritable({ owner: input.owner });

  // mint the year-long token: one browser approval
  const minted = asTokenMintedOrThrow({
    minted: await context.mintToken(),
    email: input.email,
  });

  // name the account the token opens
  const profile = await context.getProfile({ accessToken: minted.token });
  if (profile.status !== 'ok')
    throw new MalfunctionError('the new token could not name its account', {
      status: profile.status,
      hint: `naught was parked; wait a few minutes, then run \`rhx brains auth set --account ${input.email}\` again`,
    });

  // a token for another account than the one asked for is never parked
  if (profile.account.email !== input.email)
    throw new ConstraintError(
      `the token is for ${profile.account.email}, not ${input.email}`,
      {
        asked: input.email,
        opened: profile.account.email,
        hint: `naught was parked; run the set again and approve as ${input.email}`,
      },
    );

  // a held account of this email in another org is never overwritten (a7)
  const recordPrior = getOneBrainAuthAccountRecord({
    home: input.home,
    brain: profile.account.brain,
    email: input.email,
  });
  assertNoOrgClash({ recordPrior, account: profile.account });

  // park the token at reach = its email; a fault names that naught was parked
  const held = await context.getSlotEmails({ owner: input.owner });
  await context
    .setSlotToken({
      owner: input.owner,
      email: input.email,
      token: minted.token,
    })
    .catch((fault: unknown) => {
      // a keyrack state the caller must fix stays theirs (exit 2); any other fault is ours (exit 1)
      const ErrorOfOwner =
        fault instanceof ConstraintError ? ConstraintError : MalfunctionError;
      throw new ErrorOfOwner(
        'the new token could not be parked in the keyrack',
        {
          email: input.email,
          hint: `the park did not complete, and a retry overwrites any part written. check \`rhx keyrack status\`, then run \`rhx brains auth set --account ${input.email}\` again`,
          cause: fault instanceof Error ? fault : undefined,
        },
      );
    });

  // the token is parked now; a fault past here names that it landed, so the human never retries
  //   blind (r7)
  const scopesRenewed = await asPostParkFaultNamed(
    { email: input.email },
    async () => {
      // record who the account is and when its token lapses; keep its last known week, re-read
      //   under the record's lock so a `get` that keeps a week meanwhile is not lost (r7)
      await setBrainAuthAccountRecordMutated({
        home: input.home,
        brain: profile.account.brain,
        email: input.email,
        mutate: ({ prior }) =>
          new BrainAuthAccountRecord({
            account: profile.account,
            plan: profile.plan,
            lapsesAt: minted.lapsesAt,
            weekLast: prior?.weekLast ?? null,
          }),
      });

      // a renewal: every scope that held the account takes the new token
      return setBrainAuthHoldersRenewed({
        home: input.home,
        brain: profile.account.brain,
        email: input.email,
        token: minted.token,
      });
    },
  );

  return {
    account: profile.account,
    plan: profile.plan,
    lapsesAt: minted.lapsesAt,
    outcome: held?.includes(input.email) ? 'renewed' : 'stored',
    scopesRenewed,
  };
};

/**
 * .what = the minted token, or the error each other mint outcome names
 * .why = a declined or abandoned approval is the human's to retry (exit 2); a provider fault is not
 */
const asTokenMintedOrThrow = (input: {
  minted: ClaudeTokenMinted;
  email: string;
}): Extract<ClaudeTokenMinted, { status: 'ok' }> => {
  const retry = `rhx brains auth set --account ${input.email}`;
  if (input.minted.status === 'ok') return input.minted;
  if (input.minted.status === 'refused')
    throw new ConstraintError('the approval was declined', {
      reason: input.minted.reason,
      hint: `naught was parked; run \`${retry}\` and approve in the browser`,
    });
  if (input.minted.status === 'closed')
    throw new ConstraintError('the mint did not complete', {
      hint: `no approval arrived; naught was parked. run \`${retry}\` again`,
    });
  throw new MalfunctionError('the provider did not mint a token', {
    status: input.minted.status,
    hint: `naught was parked; wait a few minutes, then run \`${retry}\` again`,
  });
};

/**
 * .what = run the steps after the park, and name on a fault that the token already landed
 * .why = r7 — the keyrack holds the new token by then; a bare lower-layer error would read as a set
 *   that failed whole, while the record and the holders are what lag
 * .note = every fault is rethrown, wrapped, with its cause; none is swallowed
 */
const asPostParkFaultNamed = async <T>(
  input: { email: string },
  logic: () => Promise<T>,
): Promise<T> => {
  try {
    return await logic();
  } catch (fault) {
    // every fault is wrapped, never filtered; isNativeError holds across realms, where `instanceof` fails
    throw new MalfunctionError(
      'the new token is parked, but its record or holders were not refreshed',
      {
        email: input.email,
        hint: `the keyrack holds the new token; \`rhx brains auth get\` may show the old lapse until \`rhx brains auth set --account ${input.email}\` runs again (one more approval)`,
        cause: types.isNativeError(fault) ? fault : undefined,
        fault: types.isNativeError(fault) ? undefined : String(fault),
      },
    );
  }
};

/**
 * .what = refuse when the record held for this email names a different org
 * .why = a7 — one email can sit in a personal plan and a team org at once; the keyrack slot is keyed
 *   by email alone, so an overwrite would silently trade one account for the other
 * .note = an org either side leaves unnamed cannot clash
 */
const assertNoOrgClash = (input: {
  recordPrior: BrainAuthAccountRecord | null;
  account: BrainAuthAccount;
}): void => {
  const orgHeld = input.recordPrior?.account.orgId ?? null;
  const orgNew = input.account.orgId;
  if (orgHeld === null || orgNew === null || orgHeld === orgNew) return;
  throw new ConstraintError(
    'this email already holds an account in another org',
    {
      email: input.account.email,
      orgHeld,
      orgNew,
      hint: `naught was parked; approve as the org already held, or \`rhx brains auth del --account ${input.account.email} --mode apply\` first`,
    },
  );
};
