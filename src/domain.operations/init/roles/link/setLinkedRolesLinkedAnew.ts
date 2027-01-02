import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import type { RoleManifest } from '@src/domain.objects/RoleManifest';
import type { RoleRegistryManifest } from '@src/domain.objects/RoleRegistryManifest';
import { setRolesLinked } from '@src/domain.operations/invoke/link/setRolesLinked';
import { getRoleRegistryManifest } from '@src/domain.operations/manifest/getRoleRegistryManifest';
import { discoverLinkedRoles } from '@src/domain.operations/role/discoverLinkedRoles';
import { getOneRolePackage } from '@src/domain.operations/role/getOneRolePackage';
import { isRoleWantedHere } from '@src/domain.operations/role/isRoleWantedHere';

import { realpathSync } from 'node:fs';

/**
 * .what = each package role that is linked here and still wanted, put in step with the package installed now
 * .why = under pnpm a link has its package's version in it, so an install with no `prepare` leaves it dead,
 *   or on the old version. then a bare `rhx init` is a fix that works (F252)
 *
 * .note = by the steps `--roles` has, less the role's own init commands
 * .note = `changed` has each role whose links differed; a role in step already is in neither list
 * .note = a package that would not read is a fault of each of its roles, which have the links they had
 * .note = a role no longer wanted is not linked, and neither is one whose package is not installed: the
 *   hook sync names that one. a `repo=.this` role comes from no package, so it is left alone
 */
export const setLinkedRolesLinkedAnew = async (
  _input: Record<string, never>,
  context: ContextCli,
): Promise<{
  changed: RoleLinkRef[];
  faults: { ref: RoleLinkRef; error: unknown }[];
  views: { changed: string[]; reverted: string[] };
}> => {
  const { gitroot } = context;
  const contextRoot = { cwd: gitroot, gitroot };

  // each role here, as its package has it now
  const outcomes = discoverLinkedRoles({}, contextRoot).flatMap((ref) =>
    getAllRolesOfRefOrFault({ ref, gitroot }),
  );
  const { linked, faults, views } = await setRolesLinked(
    { roles: outcomes.flatMap((one) => ('role' in one ? [one] : [])) },
    contextRoot,
  );
  return {
    changed: linked.flatMap(({ ref, results }) =>
      results.some(({ status }) => status !== 'unchanged') ? [ref] : [],
    ),
    faults: [
      ...outcomes.flatMap((one) => ('error' in one ? [one] : [])),
      ...faults,
    ],
    views,
  };
};

/**
 * .what = a linked role, as its installed package declares it; none where naught is to be linked
 * .note = by the real path of the package, as `--roles` finds it, so the two make the same link
 */
const getAllRolesOfRefOrFault = (input: {
  ref: RoleLinkRef;
  gitroot: string;
}): (
  | { role: RoleManifest; repo: RoleRegistryManifest }
  | { ref: RoleLinkRef; error: unknown }
)[] => {
  const { ref, gitroot } = input;
  try {
    const root = getOneRolePackage({ ref, gitroot })?.root ?? null;
    if (root === null || !isRoleWantedHere({ ref, gitroot })) return [];
    const repo = getRoleRegistryManifest({ packageRoot: realpathSync(root) });
    return repo.roles.flatMap((role) =>
      role.slug === ref.role ? [{ role, repo }] : [],
    );
  } catch (error) {
    return [{ ref, error }];
  }
};
