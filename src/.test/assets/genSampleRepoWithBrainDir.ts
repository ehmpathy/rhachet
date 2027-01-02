import { genTempDir } from 'test-fns';

import { getBrainOndiskDir } from '@src/domain.operations/actor/enrolled/getBrainOndiskDir';
import { getOneRepoActorOndiskDir } from '@src/domain.operations/actor/enrolled/getOneRepoActorOndiskDir';

import { mkdirSync } from 'node:fs';

/**
 * .what = a temp git repo whose repo actor has an empty brain dir
 * .why = the scene of each op that reads or repairs a file in that dir
 */
export const genSampleRepoWithBrainDir = (input: {
  slug: string;
}): { repoPath: string; brainDir: string } => {
  const repoPath = genTempDir({ slug: input.slug, git: true });
  const brainDir = getBrainOndiskDir({
    actorDir: getOneRepoActorOndiskDir({ repoPath }),
  });
  mkdirSync(brainDir, { recursive: true });
  return { repoPath, brainDir };
};
