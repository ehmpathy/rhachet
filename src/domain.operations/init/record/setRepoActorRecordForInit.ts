import { ContextCli } from '@src/domain.objects/ContextCli';
import type { RoleDelta } from '@src/domain.objects/RoleDelta';
import type { RoleSlug } from '@src/domain.objects/RoleSlug';
import { asRepoActorRecordReportLines } from '@src/domain.operations/actor/repo/asRepoActorRecordReportLines';
import { getOneRepoActorRecord } from '@src/domain.operations/actor/repo/getOneRepoActorRecord';
import { getOneRepoActorRecordPath } from '@src/domain.operations/actor/repo/getOneRepoActorRecordPath';
import { setRepoActorRecordConverged } from '@src/domain.operations/actor/repo/setRepoActorRecordConverged';
import { getRoleRegistriesByConfigImplicit } from '@src/domain.operations/config/getRoleRegistriesByConfigImplicit';
import { delRoleLinksFromSlugs } from '@src/domain.operations/init/roles/link/delRoleLinksFromSlugs';
import { initRolesFromPackages } from '@src/domain.operations/init/roles/link/initRolesFromPackages';
import { discoverLinkedRoles } from '@src/domain.operations/role/discoverLinkedRoles';
import { getAllLinkedRoleRefs } from '@src/domain.operations/role/getAllLinkedRoleRefs';
import { getAllRepoThisRoleSlugs } from '@src/domain.operations/role/getAllRepoThisRoleSlugs';
import { getRoleDeltasOfKind } from '@src/domain.operations/roles/deltas/getRoleDeltasOfKind';
import { parseRoleSpecifier } from '@src/domain.operations/roles/parseRoleSpecifier';
import { getOneGitIgnoreRuleOrNull } from '@src/infra/git/getOneGitIgnoreRuleOrNull';

import { relative } from 'node:path';
import { asRoleSlugsOfManifests } from './asRoleSlugsOfManifests';
import { getAllRecordSlugsKnown } from './getAllRecordSlugsKnown';
import { getAllRoleSlugsToLink } from './getAllRoleSlugsToLink';
import { getAllRoleSpecifiersToUnlink } from './getAllRoleSpecifiersToUnlink';

/**
 * .what = converge the repo actor record for this init, then make the package links match it
 * .why = the record is the one list of roles (S7): it names every package role to link and
 *        every `.this` role to boot. so after the record converges, init links each recorded
 *        package role that is not linked, and unlinks each linked package role it does not name
 *
 * .note = runs after this init's own `--roles` links, so a seed reads the links they made
 * .note = takes the deltas unfocused: the record holds role slugs, and a `role::subject`
 *         focus rides in the foci record beside it (`setInitRoleFoci`)
 * .note = a package that fails to load hides its roles, so while any does, no recorded role
 *         is dropped as absent and no link is removed: a broken install never shrinks the record
 * .note = prints the record report when the record changed or dropped a role
 * .note = the facts are read before the record mutex, and the converge decides under it. a peer
 *   `rhx roles link` or init between the two feeds this converge a stale snapshot; the converge
 *   is idempotent, so the next init reads the fresh facts and the record heals
 * .note = the record is written before the links move. a link that fails leaves the record to
 *   name a role with no link; a boot between then and the next init omits it, since the ambient
 *   read keeps only linked refs (`asAmbientRoleRefs`), and the next init links it
 * .note = every fact is read at the gitroot, whatever the cwd: the link readers look under
 *         `context.cwd`, so from a subdir they would find no link, and the converge would
 *         drop every recorded package role as absent
 */
export const setRepoActorRecordForInit = async (
  input: { deltas: RoleDelta[] | null },
  contextCaller: ContextCli,
): Promise<{ roles: RoleSlug[]; hasPackageErrors: boolean }> => {
  const context = new ContextCli({
    cwd: contextCaller.gitroot,
    gitroot: contextCaller.gitroot,
  });

  // the facts the converge reads: the `.this` dirs, the installed package roles, the links
  const slugsThis = getAllRepoThisRoleSlugs({}, context);
  const { manifests, errors } =
    await getRoleRegistriesByConfigImplicit(context);
  const slugsInstalled = asRoleSlugsOfManifests({ manifests });
  const hasPackageErrors = errors.length > 0;
  const slugsKnown = getAllRecordSlugsKnown({
    slugsThis,
    slugsInstalled,
    slugsRecorded:
      getOneRepoActorRecord({ repoPath: context.gitroot })?.roles ?? [],
    hasPackageErrors,
  });

  // converge the record from the deltas this init was asked for
  const next = await setRepoActorRecordConverged({
    repoPath: context.gitroot,
    refsLinked: getAllLinkedRoleRefs({}, context),
    slugsThis,
    slugsKnown,
    deltas: asRecordDeltas({ deltas: input.deltas }),
  });

  // link each recorded package role not yet linked
  const refsLinked = discoverLinkedRoles({}, context);
  const slugsToLink = getAllRoleSlugsToLink({
    rolesRecorded: next.roles,
    slugsInstalled,
    refsLinked,
  });
  if (slugsToLink.length > 0)
    await initRolesFromPackages({ specifiers: slugsToLink }, context);

  // unlink each linked package role the record does not name
  const specifiersToUnlink = getAllRoleSpecifiersToUnlink({
    rolesRecorded: next.roles,
    refsLinked,
    hasPackageErrors,
  });
  await delRoleLinksFromSlugs({ slugs: specifiersToUnlink }, context);

  // report what the record became, what moved, and whether git will carry it to a clone
  const recordPath = relative(
    context.gitroot,
    getOneRepoActorRecordPath({ repoPath: context.gitroot }),
  );
  const lines = asRepoActorRecordReportLines({
    ...next,
    recordPath,
    ignoredBy: getOneGitIgnoreRuleOrNull({
      repo: context.gitroot,
      path: recordPath,
    }),
  });
  if (lines) console.log([...lines, ''].join('\n'));

  return { roles: next.roles, hasPackageErrors };
};

/**
 * .what = the `--roles` deltas as plain role slugs, per kind, for the record converge
 * .note = absent deltas (a bare init) apply naught
 */
const asRecordDeltas = (input: {
  deltas: RoleDelta[] | null;
}): {
  additions: RoleSlug[];
  subtractions: RoleSlug[];
  absolute: RoleSlug[] | null;
} => {
  const deltas = input.deltas;
  if (deltas === null)
    return { additions: [], subtractions: [], absolute: null };
  const asSlugs = (kind: RoleDelta['kind']): RoleSlug[] =>
    getRoleDeltasOfKind({ deltas, kind }).map(
      (specifier) => parseRoleSpecifier({ specifier }).role,
    );
  const absolute = asSlugs('absolute');
  return {
    additions: asSlugs('addition'),
    subtractions: asSlugs('subtraction'),
    absolute: absolute.length > 0 ? absolute : null,
  };
};
