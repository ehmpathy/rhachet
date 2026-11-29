import { asActorDirOfConfigDir } from '@src/domain.operations/actor/asActorDirOfConfigDir';
import { getOneRepoActorDirOfRepo } from '@src/domain.operations/actor/getOneRepoActorDirOfRepo';

import { join } from 'node:path';

/**
 * .what = the run ledger dir this clone writes to, found as the dispatcher finds it
 * .why = a verb run from a clone reads that clone's own receipts (vision case=5 [t4]); the
 *   dispatcher's lookup in `bin/hooks.dispatch.sh` and this one must agree
 *
 * .note = in order: the env override; the actor of CLAUDE_CONFIG_DIR, where it is an actor's
 *   brain dir; the repo actor, where `<repo>/.claude` is its brain dir; else the repo fallback
 *   `<repo>/.agent/.mech/ledger`
 * .note = the dispatcher first reads a manifest path inside an actor dir; a verb has no manifest
 *   path, and the clone's CLAUDE_CONFIG_DIR names the same actor
 */
export const getOneMechLedgerDirOfRepo = (input: {
  repoPath: string;
  configDir: string | null;
  ledgerDirOverride: string | null;
}): string => {
  // the env override wins
  if (input.ledgerDirOverride) return input.ledgerDirOverride;

  // the clone's own actor
  const actorDir = asActorDirOfConfigDir({ configDir: input.configDir });
  if (actorDir !== null) return join(actorDir, '.mech/ledger');

  // the repo actor, where `.claude` reaches its brain dir
  const repoActorDir = getOneRepoActorDirOfRepo({ repoPath: input.repoPath });
  if (repoActorDir !== null) return join(repoActorDir, '.mech/ledger');

  // the fallback of a repo with no actor dir
  return join(input.repoPath, '.agent/.mech/ledger');
};
