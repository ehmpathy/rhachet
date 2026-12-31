import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import type { RoleManifest } from '@src/domain.objects/RoleManifest';
import type { RoleRegistryManifest } from '@src/domain.objects/RoleRegistryManifest';
import type { RoleSpecifier } from '@src/domain.objects/RoleSpecifier';
import { execRoleInits } from '@src/domain.operations/invoke/init/execRoleInits';
import { asRoleLinkFaultLines } from '@src/domain.operations/invoke/link/asRoleLinkFaultLines';
import { asRoleLinkReportLines } from '@src/domain.operations/invoke/link/asRoleLinkReportLines';
import { setRolesLinked } from '@src/domain.operations/invoke/link/setRolesLinked';
import { asRoleModViewsChangedReadout } from '@src/domain.operations/mods/asRoleModViewsChangedReadout';
import { isRoleRefSame } from '@src/domain.operations/mods/isRoleRefSame';

/**
 * .what = links + inits a set of already-found roles (the source of truth link loop)
 * .why = both the absolute path (initRolesFromPackages) and the incremental
 *        add-path (setIncrementalRoles) enroll roles the same way once the slugs
 *        are found — link + init each. this is that one shared link behavior.
 *
 * .note = prints the per-role `📚 link role` tree; the caller owns any
 *   header/footer/summary output around it
 * .note = link is findsert-idempotent and execRoleInits is idempotent, so a
 *   re-linked role is a safe no-op and a mid-sequence retry recovers cleanly
 * .note = returns every linked role's concrete { repo, role } slugs
 * .note = a role that would not link, or whose init command failed, is named on stderr, and
 *   the rest go on: an init runs inside every install (F230)
 */
export const getRolesLinkedFromFound = async (
  input: {
    found: {
      specifier: RoleSpecifier;
      repo: RoleRegistryManifest;
      role: RoleManifest;
    }[];
  },
  context: ContextCli,
): Promise<RoleLinkRef[]> => {
  // every link first, under one lock; then each role's tree, and its own init commands
  const { linked, faults, views } = await setRolesLinked(
    { roles: input.found },
    context,
  );
  for (const one of linked) {
    for (const line of asRoleLinkReportLines({ linked: one }))
      console.log(line);
    const found = input.found.find(({ repo, role }) =>
      isRoleRefSame({ a: { repo: repo.slug, role: role.slug }, b: one.ref }),
    );
    if (found) await execRoleInitsOrTell(found);
  }

  // each modded view that was built anew here, since the render after it finds it in step already
  const linesViews = asRoleModViewsChangedReadout({
    roles: views.changed,
    reverted: views.reverted,
    skipped: [],
    unplaced: [],
  });
  for (const line of linesViews) console.log(line);
  if (linesViews.length > 0) console.log('');

  // each role that would not link
  for (const line of asRoleLinkFaultLines({
    faults: faults.flatMap((fault) => [{ ...fault, step: 'link' as const }]),
  }))
    console.error(line);

  return linked.flatMap(({ ref }) => [ref]);
};

/**
 * .what = one role's own init commands, run; a failure is told, and stops no other role
 */
const execRoleInitsOrTell = async (input: {
  repo: RoleRegistryManifest;
  role: RoleManifest;
}): Promise<void> => {
  try {
    await execRoleInits({ role: input.role, repo: input.repo });
  } catch (error) {
    const ref = { repo: input.repo.slug, role: input.role.slug };
    for (const line of asRoleLinkFaultLines({
      faults: [{ ref, step: 'inits', error }],
    }))
      console.error(line);
  }
};
