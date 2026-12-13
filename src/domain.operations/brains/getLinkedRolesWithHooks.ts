import { ConstraintError, MalfunctionError } from 'helpful-errors';

import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { HasRepo } from '@src/domain.objects/HasRepo';
import type { Role } from '@src/domain.objects/Role';
import type { RoleRegistry } from '@src/domain.objects/RoleRegistry';
import { toRolePackageFromRepo } from '@src/domain.objects/RoleSupplierSlug';
import { getAllRepoActorRoleRefs } from '@src/domain.operations/actor/manifest/getAllRepoActorRoleRefs';
import { ROLE_SLUG_ALWAYS_AMBIENT } from '@src/domain.operations/actor/repo/isRoleAlwaysAmbient';
import { isRolesBootCommand } from '@src/domain.operations/boot/isRolesBootCommand';
import { asRoleSlugsOfRefs } from '@src/domain.operations/init/boots/asRoleSlugsOfRefs';
import { getAllLinkedRoleRefs } from '@src/domain.operations/role/getAllLinkedRoleRefs';
import { getAllRepoDirsOfKind } from '@src/domain.operations/role/getAllRepoDirsOfKind';
import { importPackageExports } from '@src/infra/importEsmSafe/importPackageExports';

import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { getAllRepoThisRolesWithHooks } from './getAllRepoThisRolesWithHooks';

/**
 * .what = a role with each `rhachet roles boot` onBoot hook dropped
 * .why = the brain dir boot.md supersedes the role boot hook; every other hook is kept
 */
const asRoleWithoutRolesBootHooks = (input: { role: Role }): Role => {
  // a role with no onBoot array has no role boot hook to drop
  const onBrain = input.role.hooks?.onBrain;
  if (!onBrain || !Array.isArray(onBrain.onBoot)) return input.role;

  // keep each onBoot hook whose command is not a role boot
  return {
    ...input.role,
    hooks: {
      ...input.role.hooks,
      onBrain: {
        ...onBrain,
        onBoot: onBrain.onBoot.filter((hook) => !isRolesBootCommand(hook)),
      },
    },
  };
};

/**
 * .what = the ambient role slugs that pick the sweep carrier, or `any` with the fault
 * .why = a repo actor record or manifest the resolver refuses must not sink the hook sync:
 *   each actor's derivation reads it, so one bad record would fail every seat. the carrier
 *   falls back to `any`, which every ambient set keeps (F3), and the fault is surfaced
 * .note = only a ConstraintError is caught; any other error is a malfunction and is rethrown
 */
const getAmbientRoleSlugsOrFault = async (
  context: ContextCli,
): Promise<{ slugs: string[]; fault: ConstraintError | null }> => {
  try {
    const refs = await getAllRepoActorRoleRefs(
      { refsLinked: getAllLinkedRoleRefs({}, context) },
      context,
    );
    return { slugs: asRoleSlugsOfRefs({ refs }), fault: null };
  } catch (error) {
    if (!(error instanceof ConstraintError)) throw error;
    return { slugs: [ROLE_SLUG_ALWAYS_AMBIENT], fault: error };
  }
};

/**
 * .what = discovers linked roles and loads their full Role objects with hooks
 * .why = enables hook application for roles already linked into .agent/
 *
 * .note = scans .agent/repo=* directories to find linked roles; repo=.this has no package and
 *   declares no hooks of its own. it gets only the framework-owned stop sweep, armed when a
 *   `.this` boot.yml declares a budget, a role is modded, or the repo holds clones
 *   (getAllRepoThisRolesWithHooks)
 * .note = imports packages dynamically to get full Role objects with hooks.onBrain
 * .note = returns HasRepo<Role> so caller knows which repo each role came from
 * .note = `rolesHeld` narrows by role slug BEFORE the import: a repo with no held role is never
 *   loaded, so an actor's derivation imports only its own roles' packages, and a broken package
 *   it does not hold can never fail it. null = every linked role (the root hook sync)
 */
export const getLinkedRolesWithHooks = async (
  input: { rolesHeld: string[] | null },
  context: ContextCli,
): Promise<{
  roles: HasRepo<Role>[];
  errors: Array<{
    repoSlug: string;
    roleSlug: string;
    phase: 'load' | 'use';
    error: Error;
  }>;
}> => {
  const agentDir = join(context.gitroot, '.agent');
  const rolesHeld = input.rolesHeld ? new Set(input.rolesHeld) : null;
  const isHeld = (roleSlug: string): boolean =>
    !rolesHeld || rolesHeld.has(roleSlug);

  // check if .agent/ exists
  if (!existsSync(agentDir)) {
    return { roles: [], errors: [] };
  }

  // scan for repo=* directories of role packages (skip repo=.this and repo=.mods)
  // sorted: the roster is a function of the SET of dirs, never of readdir order
  const repoDirs = getAllRepoDirsOfKind({ agentDir, kinds: ['package'] });

  // 🟡 .note = DELIBERATE MUTATION — `roles` and `errors` grow by `push` across the async
  //   per-repo walk. each import may land a role or an error, never both, so two accumulators
  //   fed by one sequential pass read plainer than a partition of a mixed result list
  const roles: HasRepo<Role>[] = [];
  const errors: Array<{
    repoSlug: string;
    roleSlug: string;
    phase: 'load' | 'use';
    error: Error;
  }> = [];

  for (const repoDir of repoDirs) {
    const repoSlug = repoDir.replace('repo=', '');
    const repoPath = join(agentDir, repoDir);

    // scan for the held role=* directories within this repo; a repo with none is never imported
    const roleDirs = readdirSync(repoPath)
      .filter((name) => name.startsWith('role='))
      .filter((name) => isHeld(name.replace('role=', '')))
      .sort();
    if (roleDirs.length === 0) continue;

    const packageName = toRolePackageFromRepo(repoSlug);

    // record a failure for EVERY linked role in this repo, tagged by the phase that faulted
    // (load vs use) so the caller can point at the true layer — the same phase-accuracy the
    // twin getBrainHooksAdapterByConfigImplicit carries. one bad repo never sinks discovery
    // of the others (acc#3): the failure is isolated to this repo's roles (recorded in errors[],
    // surfaced by the caller), and the loop continues. observability, not a failhide.
    // .note-channel = this site returns structured errors[] (its caller owns presentation); its
    //   two package-load peers differ by consumer BY DESIGN — getAvailableBrains/
    //   getBrainsFromPackageExports warn via console.warn, getBrainHooksAdapterByConfigImplicit
    //   emits via console.error. the divergence is a deliberate per-consumer contract, not drift.
    const recordRepoFailure = (error: unknown, phase: 'load' | 'use'): void => {
      for (const roleDir of roleDirs) {
        errors.push({
          repoSlug,
          roleSlug: roleDir.replace('role=', ''),
          phase,
          error:
            error instanceof Error
              ? error
              : new MalfunctionError(
                  `failed to load package: ${String(error)}`,
                ),
        });
      }
    };

    // phase 1 — load the package (caller-rooted, esm-safe, isolated as a union) via the
    // shared importPackageExports leaf, the one resolution strategy across all load sites
    const loaded = await importPackageExports<{
      getRoleRegistry?: () => RoleRegistry;
    }>({
      packageName,
      fromPackageJson: `${context.gitroot}/package.json`,
    });
    if (!loaded.ok) {
      recordRepoFailure(loaded.error, 'load');
      continue;
    }

    // phase 2 — read the registry and its roles. a loaded-but-malformed registry (e.g. from
    // a stale/incompatible version, `.roles` absent) throws HERE; the catch isolates it to
    // this repo (not the load), so the loop continues to the next repo (acc#3).
    try {
      if (!loaded.module.getRoleRegistry) {
        throw new Error(
          `package ${packageName} does not export getRoleRegistry`,
        );
      }
      const registry = loaded.module.getRoleRegistry();

      // for each linked role, find it in the registry and check for hooks
      for (const roleDir of roleDirs) {
        const roleSlug = roleDir.replace('role=', '');
        const role = registry.roles.find((r) => r.slug === roleSlug);

        if (!role) {
          // use-phase: the registry loaded fine, but this role is absent from it
          errors.push({
            repoSlug,
            roleSlug,
            phase: 'use',
            error: new Error(
              `role ${roleSlug} not found in registry ${repoSlug}`,
            ),
          });
          continue;
        }

        // only include roles that have hooks.onBrain declared
        if (!role.hooks?.onBrain) continue;

        // drop each role boot hook; the brain dir boot.md supersedes it. the role stays in
        // the list, so the per-author reconcile deletes its extant role boot hooks
        roles.push({
          ...asRoleWithoutRolesBootHooks({ role }),
          repo: registry.slug,
        });
      }
    } catch (error) {
      recordRepoFailure(error, 'use');
    }
  }

  // a budgeted `.this` boot, a mod, or a clone dir arms the built-in sweep, which joins the same
  //   sync as a supplier's
  // .note = where a clone or a mod arms the sweep, every seat carries it, whatever roles its actor
  //   holds: each clone owes its own drift check at its stop, and a mod fault is the repo's, so a
  //   seat that holds no carrier role must still be pestered at its stop. a sweep a `.this` budget
  //   alone arms rides the actors that hold its carrier, as the budget is that role's own
  //   the carrier must be a role every bare enroll boots, so the ambient set comes from the one
  //   resolver the boot render and enroll read: the `ambient:` actor under a manifest, else the
  //   repo actor record (or its seed)
  const ambient = await getAmbientRoleSlugsOrFault(context);
  if (ambient.fault && isHeld('any'))
    errors.push({
      repoSlug: '.this',
      roleSlug: 'any',
      phase: 'load',
      error: ambient.fault,
    });
  const repoThis = getAllRepoThisRolesWithHooks({
    gitroot: context.gitroot,
    rolesAmbient: ambient.slugs,
  });
  roles.push(
    ...repoThis.roles.filter(
      (role) =>
        repoThis.isCloned || repoThis.isArmedByMods || isHeld(role.slug),
    ),
  );
  errors.push(
    ...repoThis.errors
      .filter((one) => isHeld(one.roleSlug))
      .map((one) => ({ ...one, phase: 'load' as const })),
  );

  return { roles, errors };
};
