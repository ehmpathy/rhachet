import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import type { RoleManifest } from '@src/domain.objects/RoleManifest';
import type { RoleRegistryManifest } from '@src/domain.objects/RoleRegistryManifest';
import { getAllRoleModEntries } from '@src/domain.operations/mods/getAllRoleModEntries';
import { isRepoModded } from '@src/domain.operations/mods/isRepoModded';
import { withRoleViewLock } from '@src/domain.operations/role/withRoleViewLock';

import { execRoleLink, type RoleLinked } from './execRoleLink';

/**
 * .what = roles, each linked to what its package has now; what was done, and which would not link
 * .why = the one way a link is made (F256). all of it is under the lock that guards a role's dirs, and each
 *   modded view is put in step before the lock is let go, so no init ever puts a role back to its
 *   published form
 *
 * .note = a role that would not link is told, and has what it had; the rest link (F230)
 * .note = `views` names each modded view this rewrote. a mod it refused is told by the render that comes next
 */
export const setRolesLinked = async (
  input: { roles: { role: RoleManifest; repo: RoleRegistryManifest }[] },
  context: ContextCli,
): Promise<{
  linked: RoleLinked[];
  faults: { ref: RoleLinkRef; error: unknown }[];
  views: { changed: string[]; reverted: string[] };
}> => {
  if (input.roles.length === 0)
    return { linked: [], faults: [], views: { changed: [], reverted: [] } };
  return withRoleViewLock({ cwd: context.cwd }, async () => {
    const outcomes = input.roles.flatMap((one) => [
      getOneRoleLinkOutcome(one, context),
    ]);

    // a view is built anew where its package has other files now, though each link leads where it did
    const { slugs: roleMods } = getAllRoleModEntries({ cwd: context.cwd });
    const views = await (async () => {
      if (!isRepoModded({ roleMods }, context))
        return { changed: [], reverted: [] };
      const { syncRoleModdedViewsWithinLock } = await import(
        '@src/domain.operations/mods/syncRoleModdedViewsWithinLock'
      );
      const { changed, reverted } = await syncRoleModdedViewsWithinLock(
        { roleMods },
        context,
      );
      return { changed, reverted };
    })();

    return {
      linked: outcomes.flatMap((one) => ('linked' in one ? [one.linked] : [])),
      faults: outcomes.flatMap((one) => ('fault' in one ? [one.fault] : [])),
      views,
    };
  });
};

/**
 * .what = one role, linked, or why it would not
 * .note = any error at all: one role's fault costs the others naught, and is told whole
 */
const getOneRoleLinkOutcome = (
  input: { role: RoleManifest; repo: RoleRegistryManifest },
  context: ContextCli,
): { linked: RoleLinked } | { fault: { ref: RoleLinkRef; error: unknown } } => {
  try {
    return { linked: execRoleLink(input, context) };
  } catch (error) {
    return {
      fault: { ref: { repo: input.repo.slug, role: input.role.slug }, error },
    };
  }
};
