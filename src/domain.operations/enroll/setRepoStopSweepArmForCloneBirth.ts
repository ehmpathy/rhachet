import type { BrainSpecifier } from '@src/domain.objects/BrainSpecifier';
import { ContextCli } from '@src/domain.objects/ContextCli';
import { getBrainOndiskDir } from '@src/domain.operations/actor/enrolled/getBrainOndiskDir';
import { getOneRepoActorOndiskDir } from '@src/domain.operations/actor/enrolled/getOneRepoActorOndiskDir';
import { withBrainDirSettingsShield } from '@src/domain.operations/actor/enrolled/withBrainDirSettingsShield';
import { getActorsManifest } from '@src/domain.operations/actor/manifest/getActorsManifest';
import { getSupportedBrainCommand } from '@src/domain.operations/brain/getSupportedBrainCommand';
import {
  asRepoThisSweepCarrierRole,
  REPO_THIS_CARRIER_SLUG_FOR_MODS,
} from '@src/domain.operations/brains/asRepoThisSweepCarrierRole';
import { setHookDispatchersForTarget } from '@src/domain.operations/brains/dispatch/setHookDispatchersForTarget';
import { getAllRepoThisRolesWithHooks } from '@src/domain.operations/brains/getAllRepoThisRolesWithHooks';
import { syncAllRoleHooksIntoEachBrainRepl } from '@src/domain.operations/brains/syncAllRoleHooksIntoEachBrainRepl';
import { getBrainHooksAdapterByConfigImplicit } from '@src/domain.operations/config/getBrainHooksAdapterByConfigImplicit';
import { isActorHookSyncFault } from '@src/domain.operations/init/hooks/isActorHookSyncFault';
import { getHomeDir } from '@src/infra/getHomeDir';

import { dirname } from 'node:path';

/**
 * .what = the slug the claude code hooks adapter answers to
 */
const CLAUDE_CODE_BRAIN_OF_HOOKS: BrainSpecifier = 'anthropic/claude/code';

/**
 * .what = relay the stop sweep's carrier hook into the repo actor's settings, for a clone about
 *         to be born into a repo the sweep does not yet reach
 * .why = main arms the sweep on any clone dir (`getOneStopSweepRelevance.isCloned`), but only the
 *        hook sync relays the hook, and the enroll copies the repo actor's settings before it
 *        makes the clone dir. so the first clone of an unarmed repo would boot with no stop hook,
 *        and a consumer's defect its birth found would never hold a stop. this writes that same
 *        clone arm one step early, so the clone it births holds it from its first stop
 *
 * .note = the same carrier, the same hook, the same writers as the hook sync: no new kind of arm.
 *   no prune runs, so every other role's hook is left as it was
 * .note = under `.agent/actors.yml` each actor's hooks derive from the linked roles' union, never
 *   the repo actor's file, so the relay there is the hook sync's alone; this returns `false`
 * .note = a write the brain refuses is returned as `fault`, never thrown: the clone is still born
 *   (`rule.forbid.content-checks-that-halt-enroll`), and the caller names the fault
 */
export const setRepoStopSweepArmForCloneBirth = async (input: {
  repoPath: string;
  brain: BrainSpecifier;
}): Promise<{ isArmed: boolean; fault: Error | null }> => {
  // only a claude brain reads this settings file, by the hooks adapter's own slug; under a
  //   manifest the hook sync owns the relay
  const brain: BrainSpecifier | null =
    getSupportedBrainCommand({ brain: input.brain }).command === 'claude'
      ? CLAUDE_CODE_BRAIN_OF_HOOKS
      : null;
  if (!brain) return { isArmed: false, fault: null };
  if (getActorsManifest({ repoPath: input.repoPath }))
    return { isArmed: false, fault: null };

  // the carrier the sweep already has, else the one the clone dir about to be made arms
  const carrier =
    getAllRepoThisRolesWithHooks({ gitroot: input.repoPath }).roles[0] ??
    asRepoThisSweepCarrierRole({
      gitroot: input.repoPath,
      roleSlug: REPO_THIS_CARRIER_SLUG_FOR_MODS,
    });

  // write into the repo actor's brain dir, inside the shield: an adapter that predates the
  //   layout writes `settings.json` by name, an arrow to the human's home settings
  const brainDir = getBrainOndiskDir({
    actorDir: getOneRepoActorOndiskDir({ repoPath: input.repoPath }),
  });
  const configTargetDir = dirname(brainDir);
  const context = new ContextCli({
    cwd: input.repoPath,
    gitroot: input.repoPath,
  });
  try {
    // a repo with no claude hooks adapter installed holds no hook at all, so naught is armed;
    //   that is the repo's shape, never a fault
    const adapter = await getBrainHooksAdapterByConfigImplicit(
      { brain, configTargetDir },
      context,
    );
    if (!adapter) return { isArmed: false, fault: null };

    const { applied, errors } = await withBrainDirSettingsShield(
      { repoPath: input.repoPath, brainDir, home: getHomeDir() },
      async () => {
        const synced = await syncAllRoleHooksIntoEachBrainRepl(
          // `part`: only the sweep is in view, so no hook of the role's own is taken away here
          {
            roles: [{ ...carrier, hooksRead: 'part' }],
            brains: [brain],
            configTargetDir,
          },
          context,
        );
        const swapped = await setHookDispatchersForTarget(
          { brains: [brain], configTargetDir },
          context,
        );
        return {
          applied: synced.applied,
          errors: [...synced.errors, ...swapped.errors],
        };
      },
    );
    if (errors[0]) return { isArmed: false, fault: errors[0].error };
    return { isArmed: applied.length > 0, fault: null };
  } catch (error) {
    if (!isActorHookSyncFault(error)) throw error;
    return { isArmed: false, fault: error };
  }
};
