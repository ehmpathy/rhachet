import type { BrainSpecifier } from '@src/domain.objects/BrainSpecifier';
import type { ContextCli } from '@src/domain.objects/ContextCli';
import { detectBrainReplsInRepo } from '@src/domain.operations/brains/detectBrainReplsInRepo';

import { relative } from 'node:path';
import { asBrainHookDispatchEventsOfAdapter } from './asBrainHookDispatchEventsOfAdapter';
import { asRuleCountsByEvent } from './asRuleCountsByEvent';
import { asRuleCountsUnwiredByEvent } from './asRuleCountsUnwiredByEvent';
import { getAllBrainHookDispatchEventsOfAdapter } from './getAllBrainHookDispatchEventsOfAdapter';
import { getOneBrainHookDispatchOfTarget } from './getOneBrainHookDispatchOfTarget';
import { setBrainHookDispatchersViaAdapter } from './setBrainHookDispatchersViaAdapter';
import { setBrainHookDispatchManifestRederived } from './setBrainHookDispatchManifestRederived';

/**
 * .what = after the rules are synced into each manifest, hand each brain its dispatcher hooks
 * .why = the swap from one hook per rule to one hook per event lands in this one step, after
 *   the manifest it names is whole
 *
 * .note = each rule's file fields derive again first (`setBrainHookDispatchManifestRederived`), so
 *   a moved file or a changed shebang reaches the row even when its declared hook is unchanged
 * .note = a brain dir with no manifest gets no dispatcher, and loses any it held: a wire named at
 *   an absent manifest would refuse every call
 * .note = no migration runs here, so this step never writes a manifest where none is; a sync with
 *   no hooked role runs it too, to take back wires an absent manifest left behind
 * .note = a brain with no dispatch (any brain but claude code) is left to its own adapter
 * .note = a brain whose adapter refuses the write is returned in `errors`, as the per-rule sync
 *   returns a refused write per role × brain; the caller reports it, and the other brains still
 *   get their dispatchers
 */
export const setBrainHookDispatchersForTarget = async (
  input: { brains: BrainSpecifier[] | null; configTargetDir: string | null },
  context: ContextCli,
): Promise<{
  errors: Array<{ brain: BrainSpecifier; error: Error }>;
  swaps: BrainHookDispatchSwap[];
}> => {
  const brains = input.brains ?? (await detectBrainReplsInRepo(context));
  // .note = deliberate mutation — one brain at a time, in order; both lists are local
  const errors: Array<{ brain: BrainSpecifier; error: Error }> = [];
  const swaps: BrainHookDispatchSwap[] = [];
  for (const brain of brains) {
    const found = await getOneBrainHookDispatchOfTarget(
      { brain, configTargetDir: input.configTargetDir },
      context,
    );
    if (!found?.manifestPath) continue;
    const dispatch = {
      adapterOfBrain: found.adapterOfBrain,
      manifestPath: found.manifestPath,
    };

    // derive each rule's file fields again, then hand the brain its dispatchers; a refused
    //   write is this brain's, reported by the caller
    try {
      const { rules } = await setBrainHookDispatchManifestRederived({
        manifestPath: dispatch.manifestPath,
        repoPath: context.cwd,
        events: getAllBrainHookDispatchEventsOfAdapter({
          adapter: dispatch.adapterOfBrain,
        }),
      });
      const manifestPathRel = relative(context.cwd, dispatch.manifestPath);
      const swap = await setBrainHookDispatchersViaAdapter({
        adapter: dispatch.adapterOfBrain,
        rules,
        manifestPathRel,
      });
      const events = asBrainHookDispatchEventsOfAdapter({
        adapter: dispatch.adapterOfBrain,
      });
      swaps.push({
        brain,
        rules: rules?.length ?? 0,
        rulesByEvent: asRuleCountsByEvent({ rules, events }),
        rulesUnwired: asRuleCountsUnwiredByEvent({ rules, events }),
        manifestPathRel,
        ...swap,
      });
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      errors.push({ brain, error });
    }
  }
  return { errors, swaps };
};

/**
 * .what = what one brain's swap wrote: its rule count, its dispatcher count, and what moved
 * .why = the sync reports the shape it wrote, so a human sees `N rules → M dispatchers` and the
 *   role hooks that left the settings, never a silent `no changes needed`
 */
export interface BrainHookDispatchSwap {
  /** the brain cli slug the sync ran for (`anthropic/claude/code`), never its hooks adapter's slug */
  brain: BrainSpecifier;
  rules: number;
  /** each wired brain event's rule count, `0` where none; one leaf per dispatcher */
  rulesByEvent: Array<{ event: string; rules: number }>;
  /** each event whose rules no dispatcher reaches, since the brain's adapter cannot place it */
  rulesUnwired: Array<{ event: string; rules: number }>;
  manifestPathRel: string;
  dispatchers: number;
  dispatchersSet: number;
  /** dispatchers the sync removed: a stale one, or every one when the manifest is gone */
  dispatchersTakenBack: number;
  roleHooksTakenBack: number;
}
