import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { getAllAmbientRoleRefs } from '@src/domain.operations/actor/repo/getAllAmbientRoleRefs';

import { asRoleRefsOfActorExpanded } from './asRoleRefsOfActorExpanded';
import type { ActorExpanded } from './getActorExpanded';

/**
 * .what = the repo actor's roles, as linked refs, from the repo actor already expanded
 * .why = the one home of the ambient rule: no manifest → the linked roles the repo actor record
 *        names; under `ambient: '@<x>'` → the linked roles `@<x>` declares. the resolver and
 *        enroll both read it, so the two can never derive two ambient sets
 *
 * .note = takes the expanded actor so a caller that already expanded it (enroll) reads it once
 * .note = a role `@<x>` declares that is not linked is refused (`asRoleRefsOfActorExpanded`)
 */
export const getAllRepoActorRoleRefsOfExpanded = (input: {
  repoPath: string;
  refsLinked: RoleLinkRef[];
  expanded: ActorExpanded | null;
}): RoleLinkRef[] => {
  if (input.expanded === null)
    return getAllAmbientRoleRefs({
      repoPath: input.repoPath,
      refsLinked: input.refsLinked,
    });
  return asRoleRefsOfActorExpanded({
    refsLinked: input.refsLinked,
    expanded: input.expanded,
  });
};
