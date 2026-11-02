import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';

import { asAmbientRoleRefs } from './asAmbientRoleRefs';
import { asRepoActorRecordSeed } from './asRepoActorRecordSeed';
import { getOneRepoActorRecord } from './getOneRepoActorRecord';
import { getRepoActorRecordCuratedRolesOrNull } from './getRepoActorRecordCuratedRolesOrNull';

/**
 * .what = the linked refs that boot by default, per the repo actor record
 * .why = the one read of "ambient" for every reader — the boot render, the delta re-derive,
 *        enroll — so none of them derives it a second way
 *
 * .note = a read alone. an absent record reads as its seed, so a repo before its first
 *         `rhx init` still boots `any` and every package role; only init writes the record
 * .note = a legacy record reads as its seed too: it was written whole by an enroll, lenses
 *         and all, so it defines no ambient set. the next init re-seeds it (F7)
 */
export const getAllAmbientRoleRefs = (input: {
  repoPath: string;
  refsLinked: RoleLinkRef[];
}): RoleLinkRef[] => {
  const record = getOneRepoActorRecord({ repoPath: input.repoPath });
  const rolesRecorded =
    getRepoActorRecordCuratedRolesOrNull({ record }) ??
    asRepoActorRecordSeed({ refsLinked: input.refsLinked });
  return asAmbientRoleRefs({ refsLinked: input.refsLinked, rolesRecorded });
};
