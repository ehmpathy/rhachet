import type { BrainSlug } from '@src/domain.objects/BrainSlug';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import type { RoleSlug } from '@src/domain.objects/RoleSlug';
import { asActorOndiskManifestText } from '@src/domain.operations/actor/enrolled/asActorOndiskManifestText';
import { getOneRepoActorOndiskDir } from '@src/domain.operations/actor/enrolled/getOneRepoActorOndiskDir';
import { setActorOndiskManifestWithinLock } from '@src/domain.operations/actor/enrolled/setActorOndiskManifest';
import { withRepoMutex } from '@src/infra/lock/withRepoMutex';

import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { asRepoActorRecordNext } from './asRepoActorRecordNext';
import { getAllRecordSlugsKnown } from './getAllRecordSlugsKnown';
import { getOneRepoActorRecord } from './getOneRepoActorRecord';
import { getOneRepoActorRecordPath } from './getOneRepoActorRecordPath';

/**
 * .what = the brain a created repo actor record holds
 * .why = a bare `claude` is the everyday enroll, and the repo actor is its actor (F2)
 */
const REPO_ACTOR_BRAIN_DEFAULT: BrainSlug = 'claude';

/**
 * .what = converge the repo actor record: create, re-seed, drop or apply the `--roles` deltas,
 *         then write it, with `rolesCurated: true`, when it changed
 * .why = the one writer of the record (`define.invariant.repo-actor-record-is-written-only-by-init`);
 *        `rhx init` is its caller
 *
 * .note = the read and the write take the `actor.json` mutex, so a concurrent enroll or init
 *         never lands in the middle of a converge
 * .note = the known slugs are built from the record read under the mutex, so a slug a peer
 *         init recorded while a package failed to load is kept, never dropped as absent
 * .note = a found record already in canonical text is not rewritten, so a bare init leaves the
 *         tracked file untouched; one in an older format is rewritten once, same roles
 */
export const setRepoActorRecordConverged = async (input: {
  repoPath: string;
  refsLinked: RoleLinkRef[];
  slugsThis: RoleSlug[];
  slugsInstalled: RoleSlug[];
  hasPackageErrors: boolean;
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
        slugsKnown: getAllRecordSlugsKnown({
          slugsThis: input.slugsThis,
          slugsInstalled: input.slugsInstalled,
          slugsRecorded: record?.roles ?? [],
          hasPackageErrors: input.hasPackageErrors,
        }),
        deltas: input.deltas,
      });

      // write only when the file differs from the canonical text of the next record: a change,
      //   a create, or a record left in an older format. the rolesCurated flag makes every
      //   write a curated record (F7)
      const recordNext = {
        actorDir,
        brain: record?.brain ?? REPO_ACTOR_BRAIN_DEFAULT,
        roles: next.roles,
        rolesDelta: null,
        rolesCurated: true,
      };
      const textFound = getOneFileTextOrNull({
        path: getOneRepoActorRecordPath({ repoPath: input.repoPath }),
      });
      if (textFound !== asActorOndiskManifestText(recordNext))
        setActorOndiskManifestWithinLock(recordNext);
      return next;
    },
  );
};

/**
 * .what = a file's text, or null when the file is absent
 * .note = the caller has the record's mutex, so no writer lands between the check and the read
 */
const getOneFileTextOrNull = (input: { path: string }): string | null => {
  if (!existsSync(input.path)) return null;
  return readFileSync(input.path, 'utf8');
};
