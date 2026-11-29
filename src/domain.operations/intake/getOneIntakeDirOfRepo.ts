import { asActorDirOfConfigDir } from '@src/domain.operations/actor/asActorDirOfConfigDir';
import { getOneRepoActorDirOfRepo } from '@src/domain.operations/actor/getOneRepoActorDirOfRepo';

import { join } from 'node:path';

/**
 * .what = the intake dir of the clone that runs now: `<actor dir>/.intake`
 * .why = one intake per clone's actor (#857 open question 2: per clone, not per worktree); a
 *   verb run from a clone reads the words its own seat captured
 *
 * .note = in order: the env override (RHACHET_INTAKE_DIR); the actor of CLAUDE_CONFIG_DIR, where
 *   it is an actor's brain dir; the repo actor, where `<repo>/.claude` is its brain dir; else
 *   `<repo>/.agent/.intake`
 * .note = the order mirrors the mech ledger's (`getOneMechLedgerDirOfRepo`), so a clone's
 *   receipts and its words sit beside each other
 */
export const getOneIntakeDirOfRepo = (input: {
  repoPath: string;
  configDir: string | null;
  intakeDirOverride: string | null;
}): string => {
  // the env override wins
  if (input.intakeDirOverride) return input.intakeDirOverride;

  // the clone's own actor
  const actorDir = asActorDirOfConfigDir({ configDir: input.configDir });
  if (actorDir !== null) return join(actorDir, '.intake');

  // the repo actor, where `.claude` reaches its brain dir
  const repoActorDir = getOneRepoActorDirOfRepo({ repoPath: input.repoPath });
  if (repoActorDir !== null) return join(repoActorDir, '.intake');

  // the fallback of a repo with no actor dir
  return join(input.repoPath, '.agent/.intake');
};
