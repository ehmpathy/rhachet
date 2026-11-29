import { existsSync, realpathSync } from 'node:fs';
import { join } from 'node:path';

const BRAIN_DIR_SUFFIX = '/brain/.claude';
const REPO_ACTOR_DIR = '.agent/.actors/actor.via.repo=ambient';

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
  const configDir = input.configDir?.replace(/\/+$/, '') ?? '';
  if (configDir.endsWith(BRAIN_DIR_SUFFIX))
    return join(configDir.slice(0, -BRAIN_DIR_SUFFIX.length), '.intake');

  // the repo actor, where `.claude` resolves to its brain dir
  const repoActorBrain = join(input.repoPath, REPO_ACTOR_DIR, 'brain/.claude');
  const repoClaude = join(input.repoPath, '.claude');
  const isRepoActor =
    existsSync(repoClaude) &&
    existsSync(repoActorBrain) &&
    realpathSync(repoClaude) === realpathSync(repoActorBrain);
  if (isRepoActor) return join(input.repoPath, REPO_ACTOR_DIR, '.intake');

  // the fallback of a repo with no actor dir
  return join(input.repoPath, '.agent/.intake');
};
