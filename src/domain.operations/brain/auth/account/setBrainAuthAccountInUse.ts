import { ConstraintError, MalfunctionError } from 'helpful-errors';
import type { IsoTimeStamp } from 'iso-time';

import type { BrainAuthAccountRecord } from '@src/domain.objects/BrainAuthAccountRecord';
import { BrainAuthHolder } from '@src/domain.objects/BrainAuthHolder';
import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';
import { asBrainAuthSlotAbsentError } from '@src/domain.operations/brain/auth/account/asBrainAuthSlotAbsentError';
import {
  type ContextBrainAuthAccount,
  genContextBrainAuthAccount,
} from '@src/domain.operations/brain/auth/account/genContextBrainAuthAccount';
import { getAllBrainAuthScopesFromScope } from '@src/domain.operations/brain/auth/account/holder/getAllBrainAuthScopesFromScope';
import { getOneBrainAuthHolderNearest } from '@src/domain.operations/brain/auth/account/holder/getOneBrainAuthHolderNearest';
import { getOneBrainAuthScopeRead } from '@src/domain.operations/brain/auth/account/holder/getOneBrainAuthScopeRead';
import { isBrainAuthScopeSame } from '@src/domain.operations/brain/auth/account/holder/isBrainAuthScopeSame';
import { setBrainAuthHolder } from '@src/domain.operations/brain/auth/account/holder/setBrainAuthHolder';
import { withBrainAuthHolderMutex } from '@src/domain.operations/brain/auth/account/holder/withBrainAuthHolderMutex';
import { isBrainAuthTokenLapseNear } from '@src/domain.operations/brain/auth/account/isBrainAuthTokenLapseNear';
import { getOneBrainAuthAccountRecord } from '@src/domain.operations/brain/auth/account/record/getOneBrainAuthAccountRecord';
import { asBrainAuthSlotUnlockHint } from '@src/domain.operations/brain/auth/account/slot/asBrainAuthSlotUnlockHint';
import { getAllBrainAuthEnvOutrankers } from '@src/domain.operations/brain/auth/getAllBrainAuthEnvOutrankers';

/**
 * .what = the account a scope reads, and the scope it reads it from
 * .why = `use` proves a move by the account a spawn at the scope would take, before and after
 */
export type BrainAuthScopeRead = {
  email: string;
  orgId: string | null;
  via: BrainAuthScope;
};

/**
 * .what = put a parked account to use at a scope: copy its token to the scope's holder, proven by a
 *   read back
 * .why = case=3, case=4 — `brains auth use` moves work onto an account at grove, repo, tree, or one
 *   clone; the proof is the account the scope reads after, never the write's exit
 * .note = refuses before any write when an env credential outranks every holder (case=8 [t0]), when
 *   the account is not parked (case=5 [t0]), or when its token has lapsed (case=5 [t1])
 * .note = a token never rotates, so the account it displaced stays parked and usable, and one account
 *   may sit at many scopes at once
 * .note = a revoke cannot be known without a provider call; `use` lands it, and `get` shows `revoked`
 *   (case=5 [t2])
 */
export const setBrainAuthAccountInUse = async (
  input: {
    owner: string | null;
    home: string;
    brain: string;
    email: string;
    scope: BrainAuthScope;
    cwd: string;
    env: NodeJS.ProcessEnv;
    now: IsoTimeStamp;
  },
  context: ContextBrainAuthAccount = genContextBrainAuthAccount(),
): Promise<{
  outcome: 'landed' | 'unchanged';
  scope: BrainAuthScope;
  before: BrainAuthScopeRead | null;
  after: BrainAuthScopeRead;
  warns: string[];
}> => {
  // an env credential outranks every holder: the move would never reach a clone of this env
  const outrankers = getAllBrainAuthEnvOutrankers({ env: input.env });
  if (outrankers.length)
    throw new ConstraintError('use would not land', {
      target: input.email,
      outrankers,
      hint: `unset ${outrankers.join(', ')} where clones spawn; it outranks every holder`,
    });

  // the account must be parked, and open
  const token = await getOneBrainAuthTokenParked(
    { owner: input.owner, email: input.email },
    context,
  );

  // a lapsed token is refused by its lapse date, with no provider call
  const record = getOneBrainAuthAccountRecord({
    home: input.home,
    brain: input.brain,
    email: input.email,
  });
  if (record && record.lapsesAt <= input.now)
    throw new ConstraintError(`the token for ${input.email} has lapsed`, {
      lapsedAt: record.lapsesAt,
      hint: `mint a new one: rhx brains auth set --account ${input.email}`,
    });

  // a near lapse or a capped week is allowed, and named, from the record alone
  const warns = asUseWarns({ record, email: input.email, now: input.now });

  // the chain a spawn at this scope reads, from the scope itself outward
  const chain = getAllBrainAuthScopesFromScope({
    scope: input.scope,
    cwd: input.cwd,
  });
  const readOf = () =>
    getOneBrainAuthScopeRead({
      holder: getOneBrainAuthHolderNearest({
        home: input.home,
        brain: input.brain,
        scopes: chain,
      }),
      home: input.home,
      brain: input.brain,
    });

  // read, write, and read back under the scope's holder lock, so a rival `use` takes its turn after
  //   ours and reads our account as its before, never lands between our write and our report (r7)
  return withBrainAuthHolderMutex(
    { home: input.home, brain: input.brain, scope: input.scope },
    async () => {
      // the account the scope reads before the move
      const before = readOf();
      const holderOwn = chain[0]!;
      const isAlreadyHere =
        !!before &&
        isBrainAuthScopeSame({ a: before.via, b: holderOwn }) &&
        before.email === input.email;
      if (isAlreadyHere && before)
        return {
          outcome: 'unchanged' as const,
          scope: input.scope,
          before,
          after: before,
          warns,
        };

      // copy the token to the scope's own holder
      setBrainAuthHolder({
        home: input.home,
        brain: input.brain,
        holder: new BrainAuthHolder({
          scope: input.scope,
          email: input.email,
          token,
        }),
      });

      // read back what the scope now reads; only the target, from the scope's own holder, has landed
      //   - another account there is a write that bypassed the lock (case=8 [t1])
      //   - no account, or the target read from a farther holder, is a write that never took (case=8 [t0b])
      const after = readOf();
      const isOwnHolder =
        !!after && isBrainAuthScopeSame({ a: after.via, b: holderOwn });
      if (!after || after.email !== input.email || !isOwnHolder)
        throw new MalfunctionError(
          after && after.email !== input.email
            ? `${asScopeName({ scope: input.scope })} changed mid-use`
            : 'use did not land',
          {
            target: asAccountName({
              email: input.email,
              orgId: record?.account.orgId ?? null,
            }),
            after: after ? asAccountName(after) : 'none',
            hint: 'naught was lost; retry the use',
          },
        );
      return {
        outcome: 'landed' as const,
        scope: input.scope,
        before,
        after,
        warns,
      };
    },
  );
};

/**
 * .what = what a human should know about the target before it spends: a near lapse, a capped week
 * .why = vision `use × near lapse` and `use × capped` — both are allowed, and each is named with
 *   its fix or its wait
 * .note = read from the record alone, with no provider call: the week is the last one `get` read,
 *   so a capped week whose reset has passed names naught
 */
const asUseWarns = (input: {
  record: BrainAuthAccountRecord | null;
  email: string;
  now: IsoTimeStamp;
}): string[] => {
  if (!input.record) return [];
  const isLapseNear = isBrainAuthTokenLapseNear({
    lapsesAt: input.record.lapsesAt,
    now: input.now,
  });
  const weekCappedResetsAt = input.record.weekLast?.window.capped
    ? input.record.weekLast.window.resetsAt
    : null;
  return [
    ...(isLapseNear
      ? [
          `the token lapses ${input.record.lapsesAt.slice(0, 10)}; renew with rhx brains auth set --account ${input.email}`,
        ]
      : []),
    ...asWeekCappedWarns({ resetsAt: weekCappedResetsAt, now: input.now }),
  ];
};

/**
 * .what = the warn for a week the last read found capped, while its reset is still ahead
 * .why = a use onto a capped account lands, but a clone on it cannot work until the reset; the
 *   human hears so before the clone stalls
 */
const asWeekCappedWarns = (input: {
  resetsAt: IsoTimeStamp | null;
  now: IsoTimeStamp;
}): string[] =>
  input.resetsAt && input.resetsAt > input.now
    ? [
        `the week was capped at the last read, until ${input.resetsAt.slice(0, 10)}; a clone on it waits for that reset`,
      ]
    : [];

/**
 * .what = the parked token for an account, or the refusal its absence names
 * .why = an absent account lists what is held; a locked one names the unlock, never "absent"
 */
const getOneBrainAuthTokenParked = async (
  input: { owner: string | null; email: string },
  context: ContextBrainAuthAccount,
): Promise<string> => {
  const slot = await context.getSlotToken(input);
  if (slot.status === 'granted') return slot.token;
  if (slot.status === 'absent')
    throw asBrainAuthSlotAbsentError({
      email: input.email,
      owner: input.owner,
      held: await context.getSlotEmails({ owner: input.owner }),
    });
  throw new ConstraintError(
    'the keyrack holds this account, but will not open it',
    {
      email: input.email,
      status: slot.status,
      hint: slot.fix ?? asBrainAuthSlotUnlockHint({ owner: input.owner }),
    },
  );
};

/**
 * .what = an account named by email and org, as the compare shows it
 * .why = case=8 [t0b] — the wish proves a use by email and org, so both sides of a failed compare
 *   name both
 */
const asAccountName = (input: {
  email: string;
  orgId: string | null;
}): string => `${input.email} in ${input.orgId ?? 'org unknown'}`;

/**
 * .what = a scope's name in an error header
 * .why = case=8 [t1] — the header names which scope moved under the use, e.g. `clone @:driver2`
 */
const asScopeName = (input: { scope: BrainAuthScope }): string =>
  input.scope.kind === 'clone'
    ? `clone @:${input.scope.ref}`
    : input.scope.kind;
