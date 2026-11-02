import type { BrainSlug } from '@src/domain.objects/BrainSlug';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import type { RoleSlug } from '@src/domain.objects/RoleSlug';
import { getOneRepoActorOndiskDir } from '@src/domain.operations/actor/enrolled/getOneRepoActorOndiskDir';
import { setActorOndiskManifestWithinLock } from '@src/domain.operations/actor/enrolled/setActorOndiskManifest';
import { withRepoMutex } from '@src/infra/lock/withRepoMutex';

import { mkdirSync } from 'node:fs';
import { asRepoActorRecordNext } from './asRepoActorRecordNext';
import { getOneRepoActorRecord } from './getOneRepoActorRecord';
import { getOneRepoActorRecordPath } from './getOneRepoActorRecordPath';

/**
 * .what = the brain a created repo actor record holds
 * .why = a bare `claude` is the everyday enroll, and the repo actor is its actor (F2)
 */
const REPO_ACTOR_BRAIN_DEFAULT: BrainSlug = 'claude';

/**
 * .what = converge the repo actor record: create, re-seed, drop or apply the `--roles` deltas,
 *         then write it, marked as curated, when it changed
 * .why = the one writer of the record (`define.invariant.repo-actor-record-is-written-only-by-init`);
 *        `rhx init` is its caller
 *
 * .note = the read and the write hold the `actor.json` mutex, so a concurrent enroll or init
 *         never lands in the middle of a converge
 * .note = a found record that needs no change is not rewritten, so a bare init leaves the
 *         tracked file untouched
 */
export const setRepoActorRecordConverged = async (input: {
  repoPath: string;
  refsLinked: RoleLinkRef[];
  slugsThis: RoleSlug[];
  slugsKnown: RoleSlug[];
  deltas: {
    additions: RoleSlug[];
    subtractions: RoleSlug[];
    absolute: RoleSlug[] | null;
  };
}): Promise<ReturnType<typeof asRepoActorRecordNext>> => {
  const actorDir = getOneRepoActorOndiskDir({ repoPath: input.repoPath });
  mkdirSync(actorDir, { recursive: true });
  return withRepoMutex(
    {
      repoPath: input.repoPath,
      path: getOneRepoActorRecordPath({ repoPath: input.repoPath }),
    },
    async () => {
      // read under the mutex, so the converge acts on the record as it stands now
      const record = getOneRepoActorRecord({ repoPath: input.repoPath });
      const next = asRepoActorRecordNext({
        record,
        refsLinked: input.refsLinked,
        slugsThis: input.slugsThis,
        slugsKnown: input.slugsKnown,
        deltas: input.deltas,
      });

      // write only a change; the mark makes every write a curated record (F7)
      if (next.effect !== 'FOUND')
        setActorOndiskManifestWithinLock({
          actorDir,
          brain: record?.brain ?? REPO_ACTOR_BRAIN_DEFAULT,
          roles: next.roles,
          rolesDelta: null,
          rolesCurated: true,
        });
      return next;
    },
  );
};
