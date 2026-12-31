import type { BrainHook } from '@src/domain.objects/BrainHook';
import type { BrainHooksAdapter } from '@src/domain.objects/BrainHooksAdapter';
import type { BrainSpecifier } from '@src/domain.objects/BrainSpecifier';
import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { HasRepo } from '@src/domain.objects/HasRepo';
import type { Role } from '@src/domain.objects/Role';
import type { HasHooksRead } from '@src/domain.objects/RoleHooksRead';

import { detectBrainReplsInRepo } from './detectBrainReplsInRepo';
import { getOneBrainHooksAdapterForSync } from './dispatch/getOneBrainHooksAdapterForSync';
import { syncOneRoleHooksIntoOneBrainRepl } from './syncOneRoleHooksIntoOneBrainRepl';

/**
 * .what = syncs all role hooks into each detected brain repl
 * .why = orchestrates hook sync across multiple brains and roles
 *
 * .note = claude code's role hooks land as rules in the dispatch manifest; every other brain's land as
 *   its own per-rule hooks
 * .note = one hook that can't be written is an error beside what was applied, so it costs no other
 */
export const syncAllRoleHooksIntoEachBrainRepl = async (
  input: {
    roles: HasHooksRead<HasRepo<Role>>[];
    brains?: BrainSpecifier[];
    configTargetDir?: string;
  },
  context: ContextCli,
): Promise<{
  applied: Array<{
    role: HasRepo<Role>;
    brain: BrainSpecifier;
    hooks: {
      created: BrainHook[];
      updated: BrainHook[];
      deleted: BrainHook[];
      unchanged: BrainHook[];
    };
  }>;
  errors: Array<{
    role: HasRepo<Role>;
    brain: BrainSpecifier;
    error: Error;
  }>;
}> => {
  // which brains
  const brainSlugs = input.brains ?? (await detectBrainReplsInRepo(context));

  // .note = deliberate mutation: both lists grow one role and brain at a time, in order
  const applied: Array<{
    role: HasRepo<Role>;
    brain: BrainSpecifier;
    hooks: {
      created: BrainHook[];
      updated: BrainHook[];
      deleted: BrainHook[];
      unchanged: BrainHook[];
    };
  }> = [];
  const errors: Array<{
    role: HasRepo<Role>;
    brain: BrainSpecifier;
    error: Error;
  }> = [];

  // derive each brain's adapter once (the config write path may be an actor dir); a lookup
  //   that throws is kept as that brain's fault, recorded per role below as before
  //   .note = sequential, so an adapter's own console output stays in brain order
  //   .note = only when a role exists: no role, no lookup, as before
  // .note = deliberate mutation — the list grows one brain at a time, in order
  const adapters: Array<{
    adapter: BrainHooksAdapter | null;
    fault: unknown;
  }> = [];
  if (input.roles.length > 0)
    for (const brain of brainSlugs) {
      try {
        const found = await getOneBrainHooksAdapterForSync(
          { brain, configTargetDir: input.configTargetDir ?? null },
          context,
        );
        adapters.push({ adapter: found?.adapter ?? null, fault: null });
      } catch (error) {
        adapters.push({ adapter: null, fault: error });
      }
    }

  // sync each role × brain combination
  for (const role of input.roles) {
    for (const [index, brain] of brainSlugs.entries()) {
      try {
        const { adapter, fault } = adapters[index] ?? {
          adapter: null,
          fault: null,
        };
        if (fault) throw fault;

        if (!adapter) {
          errors.push({
            role,
            brain,
            error: new Error(`no adapter found for brain '${brain}'`),
          });
          continue;
        }

        // sync role hooks; a refused one is told beside the rest
        const { hooks, refused } = await syncOneRoleHooksIntoOneBrainRepl({
          role,
          adapter,
        });
        applied.push({ role, brain, hooks });
        for (const { error } of refused) errors.push({ role, brain, error });
      } catch (error) {
        errors.push({
          role,
          brain,
          error: error instanceof Error ? error : new Error(String(error)),
        });
      }
    }
  }

  return { applied, errors };
};
