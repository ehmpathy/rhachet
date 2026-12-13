import { getOneRepoActorOndiskDir } from '@src/domain.operations/actor/enrolled/getOneRepoActorOndiskDir';

import { join } from 'node:path';

/**
 * .what = the path of the repo actor record — `actor.via.repo=ambient/actor.json`
 * .why = one formula for every reader and writer of the record
 */
export const getOneRepoActorRecordPath = (input: {
  repoPath: string;
}): string =>
  join(getOneRepoActorOndiskDir({ repoPath: input.repoPath }), 'actor.json');
