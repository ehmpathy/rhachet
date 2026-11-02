import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { getAllAmbientRoleRefs } from '@src/domain.operations/actor/repo/getAllAmbientRoleRefs';

import { asRoleRefsOfActorExpanded } from './asRoleRefsOfActorExpanded';
import { getOneActorExpandedOfRepo } from './getOneActorExpandedOfRepo';

/**
 * .what = the repo actor's roles, as linked refs — the linked roles the repo actor record
 *         names with no manifest, or the linked roles the `ambient:` actor declares under one
 * .why = the repo actor holds the ambient roles, and only it (`term=ambient`). with no
 *        manifest the ambient roles are those the record names (`getAllAmbientRoleRefs`), so a
 *        `.this` lens never boots by default; under `ambient: '@<x>'` they are `@<x>`'s roles,
 *        so a bare `claude` boots `@<x>` and a delta actor (`-driver`) re-derives from `@<x>`
 *        (`inventory.of=requirements.case=2`)
 *
 * .note = init links the union of every declared actor, so more roles are linked than the
 *         repo actor holds; the render and the enroll each read this narrowed set
 * .note = a `.this` role is ambient only where the record names it, or where the `ambient:`
 *         actor declares it (`.this/<role>`)
 */
export const getAllRepoActorRoleRefs = async (
  input: { refsLinked: RoleLinkRef[] },
  context: ContextCli,
): Promise<RoleLinkRef[]> => {
  // the `ambient:` actor, expanded; no manifest → the repo actor record names the roles
  const expanded = await getOneActorExpandedOfRepo(
    { actor: { ambient: true } },
    context,
  );
  if (expanded === null)
    return getAllAmbientRoleRefs({
      repoPath: context.gitroot,
      refsLinked: input.refsLinked,
    });
  return asRoleRefsOfActorExpanded({ refsLinked: input.refsLinked, expanded });
};
