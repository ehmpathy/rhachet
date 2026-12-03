import type { BrainAuthHolder } from '@src/domain.objects/BrainAuthHolder';
import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';
import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';
import { getAllClonesOfRepo } from '@src/domain.operations/clone/getAllClonesOfRepo';
import { getCloneReachState } from '@src/domain.operations/clone/getCloneReachState';

import { existsSync } from 'node:fs';

/**
 * .what = the holders no spawn will ever read again: a clone holder whose clone is dead, and a tree
 *   or repo holder whose checkout is gone
 * .why = case=13 — `get` and `del` mark such a copy, so a human sees a stale copy rather than a seat
 *   in use; `del` sweeps the copy at a gone checkout, since no `use` can ever reach that scope again
 * .note = a clone holder is keyed by its ref alone, so only the clones of this repo can be judged:
 *   it is `dead` when every clone of this repo with that slug or serial reads DEAD. a ref that no
 *   clone here carries may belong to another repo, so it is never marked
 * .note = each reach check is a local socket or pid probe, never a provider call
 */
export const getAllBrainAuthHoldersOrphaned = async (input: {
  holders: BrainAuthHolder[];
  repoPath: string;
}): Promise<BrainAuthOrphan[]> => {
  // a tree or repo holder whose dir is gone
  const absent = getAllOrphansAtGoneCheckouts({ holders: input.holders });

  // a clone holder whose clones in this repo are all dead
  const dead = await getAllOrphansAtDeadClones(input);

  return [...absent, ...dead];
};

type BrainAuthOrphan = { scope: BrainAuthScope; orphan: 'dead' | 'absent' };

/**
 * .what = the holders at a tree or repo whose checkout is gone from disk, marked `absent`
 * .why = case=13 — no `use` or spawn can reach such a scope again
 */
const getAllOrphansAtGoneCheckouts = (input: {
  holders: BrainAuthHolder[];
}): BrainAuthOrphan[] =>
  asOrphansMarked({
    scopes: input.holders
      .map((holder) => holder.scope)
      .filter((scope) => isScopeDirGone({ scope })),
    orphan: 'absent',
  });

/**
 * .what = the clone holders whose clones in this repo all read DEAD, marked `dead`
 * .why = case=13 — `get` and `del` show such a copy as stale, and `clone prune` sweeps it
 * .note = the clone list is read only when a clone holder exists, so the common case skips it
 */
const getAllOrphansAtDeadClones = async (input: {
  holders: BrainAuthHolder[];
  repoPath: string;
}): Promise<BrainAuthOrphan[]> => {
  // the scopes held at a clone
  const scopesOfClones = getAllScopesAtClones({ holders: input.holders });
  if (scopesOfClones.length === 0) return [];

  // judge each against the clones of this repo
  const scopesDead = await getAllScopesOfDeadClones({
    scopes: scopesOfClones,
    clones: getAllClonesOfRepo({ repoPath: input.repoPath }),
  });
  return asOrphansMarked({ scopes: scopesDead, orphan: 'dead' });
};

/**
 * .what = the scopes of the holders that sit at a clone
 * .why = only a clone holder can be judged by its clone's reach
 */
const getAllScopesAtClones = (input: {
  holders: BrainAuthHolder[];
}): BrainAuthScope[] =>
  input.holders
    .map((holder) => holder.scope)
    .filter((scope) => scope.kind === 'clone');

/**
 * .what = the clone scopes whose clones in this repo all read DEAD
 * .why = each reach check is a local probe; they run at once, and each verdict rides its scope
 */
const getAllScopesOfDeadClones = async (input: {
  scopes: BrainAuthScope[];
  clones: CloneOndisk[];
}): Promise<BrainAuthScope[]> => {
  // judge each scope, its verdict kept beside it
  const judged = await Promise.all(
    input.scopes.map(async (scope) => ({
      scope,
      isDead: await isCloneRefDead({ ref: scope.ref, clones: input.clones }),
    })),
  );

  // keep the dead
  return asScopesDead({ judged });
};

/**
 * .what = the scopes judged dead
 * .why = each verdict rides its own scope, so the selection reads by field, never by position
 */
const asScopesDead = (input: {
  judged: { scope: BrainAuthScope; isDead: boolean }[];
}): BrainAuthScope[] =>
  input.judged.filter((one) => one.isDead).map((one) => one.scope);

/**
 * .what = each scope marked with one orphan mark
 * .why = `get` and `del` read the mark beside the scope it describes
 */
const asOrphansMarked = (input: {
  scopes: BrainAuthScope[];
  orphan: BrainAuthOrphan['orphan'];
}): BrainAuthOrphan[] =>
  input.scopes.map((scope) => ({ scope, orphan: input.orphan }));

/**
 * .what = whether a tree or repo scope's dir is gone from disk
 * .why = a holder for a checkout that no longer exists is one no `use` or spawn can reach again
 */
const isScopeDirGone = (input: { scope: BrainAuthScope }): boolean =>
  (input.scope.kind === 'tree' || input.scope.kind === 'repo') &&
  input.scope.ref !== null &&
  !existsSync(input.scope.ref);

/**
 * .what = whether this repo holds a clone of this ref, and every such clone reads DEAD
 * .why = a ref with no clone here is unknown, never dead
 */
const isCloneRefDead = async (input: {
  ref: string | null;
  clones: CloneOndisk[];
}): Promise<boolean> => {
  const matched = input.clones.filter(
    (clone) => clone.slug === input.ref || clone.serial === input.ref,
  );
  if (matched.length === 0) return false;
  const reaches = await Promise.all(
    matched.map((clone) => getCloneReachState({ clone })),
  );
  return reaches.every((reach) => reach === 'DEAD');
};
