import { ConstraintError, MalfunctionError } from 'helpful-errors';

import type { BrainAuthHolder } from '@src/domain.objects/BrainAuthHolder';
import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';
import { asBrainAuthScopeLabel } from '@src/domain.operations/brain/auth/account/asBrainAuthScopeLabel';
import {
  type ContextBrainAuthAccount,
  genContextBrainAuthAccount,
} from '@src/domain.operations/brain/auth/account/genContextBrainAuthAccount';
import { delBrainAuthHolder } from '@src/domain.operations/brain/auth/account/holder/delBrainAuthHolder';
import { getAllBrainAuthHoldersOfEmail } from '@src/domain.operations/brain/auth/account/holder/getAllBrainAuthHoldersOfEmail';
import { getAllBrainAuthHoldersOrphaned } from '@src/domain.operations/brain/auth/account/holder/getAllBrainAuthHoldersOrphaned';
import { getOneBrainAuthHolder } from '@src/domain.operations/brain/auth/account/holder/getOneBrainAuthHolder';
import { isBrainAuthScopeSame } from '@src/domain.operations/brain/auth/account/holder/isBrainAuthScopeSame';
import { withBrainAuthHolderMutex } from '@src/domain.operations/brain/auth/account/holder/withBrainAuthHolderMutex';
import { delBrainAuthAccountRecord } from '@src/domain.operations/brain/auth/account/record/delBrainAuthAccountRecord';
import { getOneBrainAuthAccountRecord } from '@src/domain.operations/brain/auth/account/record/getOneBrainAuthAccountRecord';
import { isErrnoFsFault } from '@src/infra/filesystem/isErrnoFsFault';
import { getOneRepoPath } from '@src/infra/host/getOneRepoPath';

type BrainAuthOrphan = { scope: BrainAuthScope; orphan: 'dead' | 'absent' };

/**
 * .what = forget a parked account: its keyrack token and its record
 * .why = case=12 — a retired seat leaves the pool; `get` stops to list it
 * .note = plan by default: the plan names what would be forgotten and writes naught
 * .note = refused while any scope holds the account, since a holder would keep a copy of a token
 *   rhachet no longer tracks; the hint names each scope to move first, and marks a dead clone's
 *   copy, which `rhx clone prune` sweeps (case=13)
 * .note = a copy at a gone checkout does not refuse: no `use` can ever reach that scope again, so
 *   the del sweeps it with the account
 * .note = the apply proves itself on a read after: the keyrack must no longer park the account,
 *   and no holder may still carry it — a sweep that faulted, or a `use` that raced the del, fails
 *   loud with each scope left
 * .note = forgets only; the token is not revoked at the provider
 * .note = an account never parked reads `absent`, so a retry after an apply is safe
 */
export const delBrainAuthAccount = async (
  input: {
    owner: string | null;
    home: string;
    brain: string;
    email: string;
    cwd: string;
    mode: 'plan' | 'apply';
  },
  context: Pick<
    ContextBrainAuthAccount,
    'getSlotEmails' | 'delSlotToken'
  > = genContextBrainAuthAccount(),
): Promise<{
  email: string;
  outcome: 'planned' | 'forgotten' | 'absent';
  forgets: Array<'keyrack' | 'record'>;
  sweeps: BrainAuthScope[];
}> => {
  // the scopes that hold the account, and which of them no spawn will read again
  const holders = getAllBrainAuthHoldersOfEmail(input);
  const orphans = await getAllBrainAuthHoldersOrphaned({
    holders,
    repoPath: getOneRepoPath({ from: input.cwd }),
  });

  // refuse while any scope that a spawn could still reach holds the account
  const scopesHeld = getAllScopesReachable({ holders, orphans });
  if (scopesHeld.length > 0)
    throw new ConstraintError('account in use', {
      email: input.email,
      scopes: scopesHeld.map((scope) => asScopeHeldLabel({ scope, orphans })),
      hint: `rhx brains auth use --account <another> --scope <each scope above>, then retry the del; a dead clone's copy is swept by rhx clone prune --mode apply`,
    });
  const sweeps = holders.map((holder) => holder.scope);

  // what is there to forget
  const isParked = (
    (await context.getSlotEmails({ owner: input.owner })) ?? []
  ).includes(input.email); // no keyrack parks naught, so the del reads absent (D9)
  const isRecorded =
    getOneBrainAuthAccountRecord({
      home: input.home,
      brain: input.brain,
      email: input.email,
    }) !== null;
  const forgets = asBrainAuthForgets({ isParked, isRecorded });
  if (forgets.length === 0 && sweeps.length === 0)
    return { email: input.email, outcome: 'absent', forgets, sweeps };
  if (input.mode === 'plan')
    return { email: input.email, outcome: 'planned', forgets, sweeps };

  // forget the token, the record, and each copy at a gone checkout; a copy whose sweep faults is
  //   named by the read after, never left to stop the rest
  if (isParked)
    await context.delSlotToken({ owner: input.owner, email: input.email });
  delBrainAuthAccountRecord({
    home: input.home,
    brain: input.brain,
    email: input.email,
  });
  const sweepFaults = await getAllSweepFaults({ ...input, scopes: sweeps });

  // prove it on a read after: no keyrack slot, and no holder left
  const isStillParked = (
    (await context.getSlotEmails({ owner: input.owner })) ?? []
  ).includes(input.email);
  if (isStillParked)
    throw new MalfunctionError(
      'the keyrack still holds the account after del',
      {
        email: input.email,
        hint: 'retry the del; if it persists, file a defect at ehmpathy/rhachet',
      },
    );
  const scopesLeft = getAllBrainAuthHoldersOfEmail(input).map((holder) =>
    asBrainAuthScopeLabel({ scope: holder.scope }),
  );
  if (scopesLeft.length > 0 || sweepFaults.length > 0)
    throw new MalfunctionError('a scope still holds the account after del', {
      email: input.email,
      scopesLeft,
      sweepFaults,
      hint: 'the keyrack token and record are forgotten; move each scope left with rhx brains auth use --account <another> --scope <scope>, or check filesystem permissions on ~/.rhachet/storage/brains.auth',
    });
  return { email: input.email, outcome: 'forgotten', forgets, sweeps };
};

type SweepFault = { scope: string; message: string };

/**
 * .what = what a del would forget: the keyrack token where it is parked, the record where it is kept
 * .why = the plan and the apply both name exactly these, in this order
 */
const asBrainAuthForgets = (input: {
  isParked: boolean;
  isRecorded: boolean;
}): Array<'keyrack' | 'record'> => {
  const candidates: { forget: 'keyrack' | 'record'; isHeld: boolean }[] = [
    { forget: 'keyrack', isHeld: input.isParked },
    { forget: 'record', isHeld: input.isRecorded },
  ];
  return candidates.filter((one) => one.isHeld).map((one) => one.forget);
};

/**
 * .what = sweep each holder, and name every sweep that did not land
 * .why = r7 — the sweep runs to the end over every scope; the faults ride the read after's error
 */
const getAllSweepFaults = async (input: {
  home: string;
  brain: string;
  email: string;
  scopes: BrainAuthScope[];
}): Promise<SweepFault[]> => {
  const faults = await Promise.all(
    input.scopes.map((scope) => getOneSweepFault({ ...input, scope })),
  );
  return faults.filter((fault): fault is SweepFault => fault !== null);
};

/**
 * .what = sweep one holder, and name the fault if the sweep does not land
 * .why = r7 — one bad copy must not stop the sweep of the rest; the read after names what is left
 * .note = the holder is re-read under its lock and deleted only while it still carries this account,
 *   so a `use` that moved the scope since the list was read keeps its holder (r7)
 * .note = the fault is surfaced, never hidden: it rides the error the read after throws
 */
const getOneSweepFault = (input: {
  home: string;
  brain: string;
  email: string;
  scope: BrainAuthScope;
}): Promise<SweepFault | null> =>
  withBrainAuthHolderMutex(input, async () => {
    try {
      const holder = getOneBrainAuthHolder(input);
      if (holder && holder.email === input.email) delBrainAuthHolder(input);
      return null;
    } catch (error) {
      if (!isErrnoFsFault(error)) throw error; // only a disk's answer is a sweep fault
      return {
        scope: asBrainAuthScopeLabel({ scope: input.scope }),
        message: error.message,
      };
    }
  });

/**
 * .what = the scopes among these holders that a spawn could still reach
 * .why = case=13 — a copy at a gone checkout never refuses a del; every other copy does
 */
const getAllScopesReachable = (input: {
  holders: BrainAuthHolder[];
  orphans: BrainAuthOrphan[];
}): BrainAuthScope[] =>
  input.holders
    .map((holder) => holder.scope)
    .filter(
      (scope) =>
        asOrphanOfScope({ orphans: input.orphans, scope }) !== 'absent',
    );

/**
 * .what = the orphan mark of one scope, or null when a spawn still reads it
 * .why = the refusal and the reach filter both ask it of one scope
 */
const asOrphanOfScope = (input: {
  orphans: BrainAuthOrphan[];
  scope: BrainAuthScope;
}): BrainAuthOrphan['orphan'] | null =>
  input.orphans.find((found) =>
    isBrainAuthScopeSame({ a: found.scope, b: input.scope }),
  )?.orphan ?? null;

/**
 * .what = a held scope as the refusal names it, with the mark of a dead clone's copy
 * .why = case=13 — a `del` refused on a held account names each scope, and a copy no spawn reads
 *   reads as such, so the human knows which to move and which is stale
 */
const asScopeHeldLabel = (input: {
  scope: BrainAuthScope;
  orphans: BrainAuthOrphan[];
}): string => {
  const label = asBrainAuthScopeLabel({ scope: input.scope });
  const orphan = asOrphanOfScope(input);
  return orphan ? `${label} (${orphan})` : label;
};
