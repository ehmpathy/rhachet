import { existsSync, realpathSync } from 'node:fs';
import { join } from 'node:path';

const BRAIN_DIR_SUFFIX = '/brain/.claude';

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
  const configDir = input.configDir?.replace(/\/+$/, '') ?? '';
  if (configDir.endsWith(BRAIN_DIR_SUFFIX))
    return join(configDir.slice(0, -BRAIN_DIR_SUFFIX.length), '.mech/ledger');

  // the repo actor, where `.claude` resolves to its brain dir
  const repoActorBrain = join(
    input.repoPath,
    '.agent/.actors/actor.via.repo=ambient/brain/.claude',
  );
  const repoClaude = join(input.repoPath, '.claude');
  const isRepoActor =
    existsSync(repoClaude) &&
    existsSync(repoActorBrain) &&
    realpathSync(repoClaude) === realpathSync(repoActorBrain);
  if (isRepoActor)
    return join(
      input.repoPath,
      '.agent/.actors/actor.via.repo=ambient/.mech/ledger',
    );

  // the fallback of a repo with no actor dir
  return join(input.repoPath, '.agent/.mech/ledger');
};
