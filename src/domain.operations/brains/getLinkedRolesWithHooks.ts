import { MalfunctionError } from 'helpful-errors';

import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { HasRepo } from '@src/domain.objects/HasRepo';
import type { Role } from '@src/domain.objects/Role';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import type { RoleRegistry } from '@src/domain.objects/RoleRegistry';
import { toRolePackageFromRepo } from '@src/domain.objects/RoleSupplierSlug';
import { isRolesBootCommand } from '@src/domain.operations/boot/isRolesBootCommand';
import { getAllRepoDirsOfKind } from '@src/domain.operations/role/getAllRepoDirsOfKind';
import { importPackageExports } from '@src/infra/importEsmSafe/importPackageExports';

import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { asRoleWithTriggHooks } from './asRoleWithTriggHooks';
import {
  asRepoThisRole,
  getAllRepoThisRolesWithHooks,
} from './getAllRepoThisRolesWithHooks';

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

    /**
     * the layer that faulted: `load`, its package won't import · `use`, its registry can't be
     *   read · `find`, the registry was read, and names no such role
     */
    phase: 'load' | 'use' | 'find';
    error: Error;
  }>;
}> => {
  const agentDir = join(context.gitroot, '.agent');
  const rolesHeld = input.rolesHeld ? new Set(input.rolesHeld) : null;
  const isWanted = (roleSlug: string): boolean =>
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
    phase: 'load' | 'use' | 'find';
    error: Error;
  }> = [];

  // what each role's `mech.yml` declares, and what this repo forbids. a fault there is in its own list,
  //   which the stop tells, so none is an error here
  // .note = loaded once there are hooks to look for: `init` has this file in its graph, and its help needs none
  const { getAllMechsOfRepo } = await import(
    '@src/domain.operations/mech/budget/getAllMechsOfRepo'
  );
  const mechs = await getAllMechsOfRepo({}, context);
  const asRoleOfBothPlaces = <TRole extends Role>(one: {
    role: TRole;
    ref: RoleLinkRef;
    bans: { source: string }[];
  }): TRole =>
    asRoleWithTriggHooks({
      ...one,
      triggs:
        mechs.roles.find(
          ({ ref }) => ref.repo === one.ref.repo && ref.role === one.ref.role,
        )?.mechs.triggs ?? [],
      chosen: mechs.chosen,
    });

  for (const repoDir of repoDirs) {
    const repoSlug = repoDir.replace('repo=', '');
    const repoPath = join(agentDir, repoDir);

    // scan for the held role=* directories within this repo; a repo with none is never imported
    const roleDirs = readdirSync(repoPath)
      .filter((name) => name.startsWith('role='))
      .filter((name) => isWanted(name.replace('role=', '')))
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
          // find-phase: the registry was read fine, and this role is absent from it
          errors.push({
            repoSlug,
            roleSlug,
            phase: 'find',
            error: new Error(
              `role ${roleSlug} not found in registry ${repoSlug}`,
            ),
          });
          continue;
        }

        // its hooks from both places; a role with none in either is no part of the list
        const roleWhole = asRoleOfBothPlaces({
          role,
          ref: { repo: repoSlug, role: roleSlug },
          bans: mechs.bans,
        });
        if (!roleWhole.hooks?.onBrain) continue;

        // drop each role boot hook; the brain dir boot.md supersedes it. the role stays in
        // the list, so the per-author reconcile deletes its extant role boot hooks
        roles.push({
          ...asRoleWithoutRolesBootHooks({ role: roleWhole }),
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
  const repoThis = getAllRepoThisRolesWithHooks({ gitroot: context.gitroot });
  const carriers = repoThis.roles.filter(
    (role) =>
      repoThis.isCloned || repoThis.isArmedByMods || isWanted(role.slug),
  );
  const rolesThisBare = mechs.roles.flatMap(({ ref }) =>
    ref.repo === '.this' && !carriers.some((one) => one.slug === ref.role)
      ? [
          asRepoThisRole({
            roleSlug: ref.role,
            roleDir: join(agentDir, 'repo=.this', `role=${ref.role}`),
            onBrain: null,
          }),
        ]
      : [],
  );

  // with what each one's own `mech.yml` declares; a ban leaves the sweep be, since no role declared it
  for (const role of [...carriers, ...rolesThisBare]) {
    const roleWhole = isWanted(role.slug)
      ? asRoleOfBothPlaces({
          role,
          ref: { repo: '.this', role: role.slug },
          bans: [],
        })
      : role;
    if (roleWhole.hooks?.onBrain) roles.push(roleWhole);
  }
  errors.push(
    ...repoThis.errors
      .filter((one) => isWanted(one.roleSlug))
      .map((one) => ({ ...one, phase: 'load' as const })),
  );

  return { roles, errors };
};
