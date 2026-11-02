import type { BrainSlug } from '@src/domain.objects/BrainSlug';
import type { RoleSlug } from '@src/domain.objects/RoleSlug';
import { REPO_ACTOR_EXID } from '@src/domain.operations/actor/enrolled/constants';
import { getOneActorOndiskManifest } from '@src/domain.operations/actor/enrolled/getOneActorOndiskManifest';
import { withAbsentAsNull } from '@src/infra/withAbsentAsNull';

import { getOneRepoActorRecordPath } from './getOneRepoActorRecordPath';

/**
 * .what = the repo actor record — `actor.via.repo=ambient/actor.json` — or null when absent
 * .why = the record is the repo's tracked definition of the ambient roles; every reader of
 *        "ambient" starts here
 *
 * .note = a corrupt or too-new record fails loud (`getOneActorOndiskManifest`)
 */
export const getOneRepoActorRecord = (input: {
  repoPath: string;
}): { brain: BrainSlug; roles: RoleSlug[]; rolesCurated: boolean } | null => {
  const manifest = withAbsentAsNull({
    read: () =>
      getOneActorOndiskManifest({
        manifestPath: getOneRepoActorRecordPath({ repoPath: input.repoPath }),
        exid: REPO_ACTOR_EXID,
      }),
  });
  if (manifest === null) return null;
  return {
    brain: manifest.brain,
    roles: manifest.roles,
    rolesCurated: manifest.rolesCurated,
  };
};
