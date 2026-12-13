import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { RoleSpecifier } from '@src/domain.objects/RoleSpecifier';
import { execRolesUnlink } from '@src/domain.operations/invoke/link/execRolesUnlink';
import { discoverLinkedRoles } from '@src/domain.operations/role/discoverLinkedRoles';
import { withRoleViewLock } from '@src/domain.operations/role/withRoleViewLock';

import { getAllRemovalTargets } from './getAllRemovalTargets';

/**
 * .what = remove the role links a set of role slugs names, and report the ones removed
 * .why = the incremental remove-path (setIncrementalRoles, the subtractions) and the actors
 *        manifest converge unenroll a role by removal of its symlink tree. the linked-set
 *        lookup, the ambiguity guard and the unlink live here, not inline in the orchestrator
 *
 * .note = removal reads the linked package set (getAllRemovalTargets guards repo-ambiguity);
 *   a slug not linked yields no target, a silent no-op. a `.this` role is never unlinked:
 *   the repo actor record drops it instead
 * .note = idempotent: execRolesUnlink drops an already-absent target, so the returned set
 *   reports only the real removals
 * .note = the unlink holds the role view lock, as the link and the modded view sync do, so a
 *   removal never lands within a view swap of another `rhx` process
 */
export const delRoleLinksFromSlugs = async (
  input: { slugs: RoleSpecifier[] },
  context: ContextCli,
): Promise<{ repo: string; role: string }[]> => {
  // no slugs → empty set
  if (input.slugs.length === 0) return [];

  // the package roles linked today: the only set a removal can name
  const linkedRoles = discoverLinkedRoles({}, context);

  // map the slugs to concrete unlink targets (fail-fast on ambiguity)
  const targets = getAllRemovalTargets({ removes: input.slugs, linkedRoles });

  // unlink each target under the role view lock; execRolesUnlink returns only those present
  return withRoleViewLock({ cwd: context.cwd }, async () =>
    execRolesUnlink({ targets }, context),
  );
};
