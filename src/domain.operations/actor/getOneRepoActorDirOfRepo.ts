import { realpathSync } from 'node:fs';
import { join } from 'node:path';

const REPO_ACTOR_DIR = '.agent/.actors/actor.via.repo=ambient';

/**
 * .what = the real path of a path, or null where it is gone
 * .note = one call, no probe before it, so a path that vanishes mid-read is an absence, never a
 *   raw ENOENT; every other errno throws
 */
const getOneRealpathOrNull = (input: { path: string }): string | null => {
  try {
    return realpathSync(input.path);
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'ENOENT'
    )
      return null;
    throw error;
  }
};

/**
 * .what = the repo actor's dir, where `<repo>/.claude` reaches its brain dir; else null
 * .why = a verb run outside a clone reads the seat a bare `claude` in the repo uses, and that seat
 *   is the repo actor only where `<repo>/.claude` is the arrow into its brain dir
 *   (`define.brain-dir-layout-is-one-for-every-actor`)
 *
 * .note = null where either path is absent, or `.claude` reaches some other dir
 */
export const getOneRepoActorDirOfRepo = (input: {
  repoPath: string;
}): string | null => {
  const actorDir = join(input.repoPath, REPO_ACTOR_DIR);
  const repoClaudeReal = getOneRealpathOrNull({
    path: join(input.repoPath, '.claude'),
  });
  const brainDirReal = getOneRealpathOrNull({
    path: join(actorDir, 'brain/.claude'),
  });
  if (repoClaudeReal === null || brainDirReal === null) return null;
  if (repoClaudeReal !== brainDirReal) return null;
  return actorDir;
};
