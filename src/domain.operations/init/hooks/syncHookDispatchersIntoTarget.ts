import type { BrainHook } from '@src/domain.objects/BrainHook';
import type { BrainSpecifier } from '@src/domain.objects/BrainSpecifier';
import type { ContextCli } from '@src/domain.objects/ContextCli';
import { genBrainHooksAdapterViaDispatchManifest } from '@src/domain.operations/brains/dispatch/genBrainHooksAdapterViaDispatchManifest';
import { getOneBrainHookDispatchOfTarget } from '@src/domain.operations/brains/dispatch/getOneBrainHookDispatchOfTarget';
import {
  type HookDispatchSwap,
  setHookDispatchersForTarget,
} from '@src/domain.operations/brains/dispatch/setHookDispatchersForTarget';
import { setHookDispatchManifest } from '@src/domain.operations/brains/dispatch/setHookDispatchManifest';
import {
  type HookDispatchManifestRepair,
  setHookDispatchManifestsRepairedForTarget,
} from '@src/domain.operations/brains/dispatch/setHookDispatchManifestsRepairedForTarget';
import { pruneOrphanedRoleHooksFromOneBrain } from '@src/domain.operations/brains/pruneOrphanedRoleHooksFromOneBrain';
import { isMechDeclaredInRepo } from '@src/domain.operations/mech/manifest/isMechDeclaredInRepo';

import { existsSync } from 'node:fs';
import { isActorHookSyncFault } from './isActorHookSyncFault';

/**
 * .what = repair each corrupt manifest, then settle each brain's dispatchers, into one target, for a
 *   sync whose linked roles hold no hook
 * .why = each event is wired whole (`*`), so a wire left at an absent or corrupt manifest refuses
 *   every tool; the sync that refusal names must settle it even when no role holds a hook
 *
 * .note = a repo that never had a hook stays wire-less, but for one that says aught of a mech: a stop there has
 *   strikes and faults to tell, so it gets a manifest with no rule in it
 * .note = a rule whose role has no hook any more goes, but for the authors named: the last hook a repo
 *   takes out has to go as any other does (F230). one per-rule hook in the settings goes the same way
 * .note = each step is caught by the one allowlist the role sync uses (`isActorHookSyncFault`)
 */
export const syncHookDispatchersIntoTarget = async (
  input: {
    authorsDesired: Set<string>;
    brains: BrainSpecifier[];
    configTargetDir: string | null;
  },
  context: ContextCli,
): Promise<{
  repairs: HookDispatchManifestRepair[];
  removed: Array<{ brain: BrainSpecifier; hooks: BrainHook[] }>;
  swaps: HookDispatchSwap[];
  faults: Array<{ error: Error }>;
}> => {
  // repair first, so the dispatcher step reads every manifest it meets
  const repairResult = await withActorHookSyncFaultCaught(() =>
    setHookDispatchManifestsRepairedForTarget(input, context),
  );
  if ('error' in repairResult)
    return {
      repairs: [],
      removed: [],
      swaps: [],
      faults: [{ error: repairResult.error }],
    };

  // take away each hook of a role that has none any more
  const pruneResult = await withActorHookSyncFaultCaught(() =>
    delOrphansOfEachBrain(input, context),
  );
  if ('error' in pruneResult)
    return {
      repairs: repairResult.repairs,
      removed: [],
      swaps: [],
      faults: [{ error: pruneResult.error }],
    };

  // then settle the dispatchers: an absent manifest takes back its wires, a readable one keeps them
  const swapResult = await withActorHookSyncFaultCaught(async () => {
    if (isMechDeclaredInRepo({ gitroot: context.gitroot }))
      await findsertManifestOfEachBrain(input, context);
    return setHookDispatchersForTarget(input, context);
  });
  if ('error' in swapResult)
    return {
      repairs: repairResult.repairs,
      removed: pruneResult.removed,
      swaps: [],
      faults: [{ error: swapResult.error }],
    };
  return {
    repairs: repairResult.repairs,
    removed: pruneResult.removed,
    swaps: swapResult.swaps,
    faults: swapResult.errors.map(({ error }) => ({ error })),
  };
};

/**
 * .what = a manifest with no rule in it, for each brain that has none
 */
const findsertManifestOfEachBrain = async (
  input: { brains: BrainSpecifier[]; configTargetDir: string | null },
  context: ContextCli,
): Promise<void> => {
  for (const brain of input.brains) {
    const found = await getOneBrainHookDispatchOfTarget(
      { brain, configTargetDir: input.configTargetDir },
      context,
    );
    if (found?.manifestPath && !existsSync(found.manifestPath))
      await setHookDispatchManifest({ path: found.manifestPath, rules: [] });
  }
};

/**
 * .what = take each hook of an author that isn't named out of each brain, where that brain has it now
 * .why = the manifest is read only where one is, since the role sync's own prune writes one where none is
 */
const delOrphansOfEachBrain = async (
  input: {
    authorsDesired: Set<string>;
    brains: BrainSpecifier[];
    configTargetDir: string | null;
  },
  context: ContextCli,
): Promise<{
  removed: Array<{ brain: BrainSpecifier; hooks: BrainHook[] }>;
}> => {
  // .note = deliberate mutation: one brain at a time, in order; the list is local
  const removed: Array<{ brain: BrainSpecifier; hooks: BrainHook[] }> = [];
  for (const brain of input.brains) {
    const found = await getOneBrainHookDispatchOfTarget(
      { brain, configTargetDir: input.configTargetDir },
      context,
    );
    if (!found) continue;
    const { adapterOfBrain, manifestPath } = found;
    const pruned = await pruneOrphanedRoleHooksFromOneBrain({
      adapter:
        manifestPath && existsSync(manifestPath)
          ? genBrainHooksAdapterViaDispatchManifest({
              adapter: adapterOfBrain,
              manifestPath,
              repoPath: context.cwd,
            })
          : adapterOfBrain,
      authorsDesired: input.authorsDesired,
    });
    if (pruned.removed.length > 0)
      removed.push({ brain, hooks: pruned.removed });
  }
  return { removed };
};

/**
 * .what = run one step; an allowlisted fault comes back as `{ error }`, all else rethrows
 */
const withActorHookSyncFaultCaught = async <T>(
  step: () => Promise<T>,
): Promise<T | { error: Error }> => {
  try {
    return await step();
  } catch (error) {
    if (!isActorHookSyncFault(error)) throw error;
    return { error };
  }
};
