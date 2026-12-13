import { ConstraintError, MalfunctionError } from 'helpful-errors';

import type { BrainSlug } from '@src/domain.objects/BrainSlug';
import type { RoleSlug } from '@src/domain.objects/RoleSlug';
import { ACTOR_MANIFEST_CORRUPT_PREFIX } from '@src/domain.operations/actor/enrolled/asActorOndiskManifestFromJson';
import { REPO_ACTOR_EXID } from '@src/domain.operations/actor/enrolled/constants';
import { getOneActorOndiskManifest } from '@src/domain.operations/actor/enrolled/getOneActorOndiskManifest';
import { withAbsentAsNull } from '@src/infra/withAbsentAsNull';

import { getOneRepoActorRecordPath } from './getOneRepoActorRecordPath';

/**
 * .what = whether an error is the manifest parse's verdict that the text is corrupt
 * .why = a corrupt repo actor record is the caller's to fix; every other fault is not
 * .note = keys on the parse's exported prefix, so a reword of the message cannot flip the class
 */
const isManifestCorruptError = (error: unknown): error is MalfunctionError =>
  error instanceof MalfunctionError &&
  error.message.includes(ACTOR_MANIFEST_CORRUPT_PREFIX);

/**
 * .what = the first line of an error's message — its headline, without the metadata block
 * .why = the parse's verdict names what is wrong ("not valid JSON"); its path and hint repeat
 *        what the record's own refusal already says, so the refusal carries the headline alone
 */
const asErrorHeadline = (input: { error: Error }): string =>
  input.error.message.split('\n')[0] ?? input.error.message;

/**
 * .what = the repo actor record — `actor.via.repo=ambient/actor.json` — or null when absent
 * .why = the record is the repo's tracked definition of the ambient roles; every reader of
 *        "ambient" starts here
 *
 * .note = a corrupt record is a ConstraintError that names its fix: the record is tracked, so
 *   a hand edit or a merge conflict left in it is the human's to repair, then `rhx init`
 * .note = a too-new record fails loud with its upgrade hint (`getOneActorOndiskManifest`)
 */
export const getOneRepoActorRecord = (input: {
  repoPath: string;
}): { brain: BrainSlug; roles: RoleSlug[]; rolesCurated: boolean } | null => {
  const recordPath = getOneRepoActorRecordPath({ repoPath: input.repoPath });

  // read the record; absent reads as null, corrupt names its fix
  const manifest = (() => {
    try {
      return withAbsentAsNull({
        read: () =>
          getOneActorOndiskManifest({
            manifestPath: recordPath,
            exid: REPO_ACTOR_EXID,
          }),
      });
    } catch (error) {
      if (!isManifestCorruptError(error)) throw error;
      return ConstraintError.throw(
        'the repo actor record is corrupt — fix actor.json, then run `rhx init`',
        {
          recordPath,
          hint: `a merge conflict: keep the roles of both sides in ${recordPath}, then \`git add\` it; or take one side whole via \`git checkout --ours -- ${recordPath}\` (or \`--theirs\`). a hand edit: \`git checkout HEAD -- ${recordPath}\`. then run \`rhx init\`. a delete drops the lenses it records, and \`rhx init\` re-seeds it from the ambient roles alone`,
          fault: asErrorHeadline({ error }),
        },
      );
    }
  })();
  if (manifest === null) return null;
  return {
    brain: manifest.brain,
    roles: manifest.roles,
    rolesCurated: manifest.rolesCurated,
  };
};
