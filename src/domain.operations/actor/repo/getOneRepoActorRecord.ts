import { ConstraintError, MalfunctionError } from 'helpful-errors';

import type { BrainSlug } from '@src/domain.objects/BrainSlug';
import type { RoleSlug } from '@src/domain.objects/RoleSlug';
import { ACTOR_MANIFEST_CORRUPT_PREFIX } from '@src/domain.operations/actor/enrolled/asActorOndiskManifestFromJson';
import { REPO_ACTOR_EXID } from '@src/domain.operations/actor/enrolled/constants';
import { getOneActorOndiskManifest } from '@src/domain.operations/actor/enrolled/getOneActorOndiskManifest';
import { withAbsentAsNull } from '@src/infra/withAbsentAsNull';

import { relative } from 'node:path';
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
 * .what = the parse's verdict alone — the first line of its message, its class prefix cut
 * .why = the verdict names what is wrong ("not valid JSON"); its path and hint repeat what the
 *        record's own refusal already says. the refusal's `✋ ConstraintError` header already
 *        names who acts, so an inner `💥 MalfunctionError:` would contradict it
 */
const asParseVerdict = (input: { error: Error }): string =>
  (input.error.message.split('\n')[0] ?? input.error.message).replace(
    /^\S+ [A-Za-z]*Error: /,
    '',
  );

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

      // the hint names the record by its repo path, short and copyable from the root;
      //   `recordPath` carries the absolute path once
      const recordPathOfRepo = relative(input.repoPath, recordPath);
      return ConstraintError.throw(
        'the repo actor record is corrupt — fix actor.json, then run `rhx init`',
        {
          recordPath,
          hint: `from the repo root. a merge conflict: keep the roles of both sides, then \`git add ${recordPathOfRepo}\`; or take one side whole via \`git checkout --ours -- ${recordPathOfRepo}\` (or \`--theirs\`). a hand edit: \`git checkout HEAD -- ${recordPathOfRepo}\`. then run \`rhx init\`. a delete drops the lenses it records, and \`rhx init\` re-seeds it from the ambient roles alone`,
          fault: asParseVerdict({ error }),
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
