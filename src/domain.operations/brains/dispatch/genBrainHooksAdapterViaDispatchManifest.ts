import type { BrainHook } from '@src/domain.objects/BrainHook';
import type { BrainHookDispatchEvent } from '@src/domain.objects/BrainHookDispatchEvent';
import type { BrainHookDispatchRule } from '@src/domain.objects/BrainHookDispatchRule';
import type { BrainHooksAdapter } from '@src/domain.objects/BrainHooksAdapter';

import { asBrainHookOfBrainHookDispatchRule } from './asBrainHookOfBrainHookDispatchRule';
import { getAllBrainHookDispatchEventsOfAdapter } from './getAllBrainHookDispatchEventsOfAdapter';
import { getOneBrainHookDispatchManifest } from './getOneBrainHookDispatchManifest';
import { getOneBrainHookDispatchRuleOfBrainHook } from './getOneBrainHookDispatchRuleOfBrainHook';
import {
  type BrainHookUnique,
  isBrainHookOfUnique,
} from './isBrainHookOfUnique';
import { setBrainHookDispatchManifest } from './setBrainHookDispatchManifest';

/**
 * .what = a hooks adapter whose store is the dispatch manifest, not the brain's settings
 * .why = the role hooks live as manifest rules; the sync and the orphan prune diff against
 *   the manifest through the same adapter contract they always used, so their reports and their
 *   declarative semantics hold. the brain's own adapter then receives one dispatcher hook per
 *   event (`setBrainHookDispatchersViaAdapter`)
 *
 * .note = `slug` is the wrapped adapter's, so a caller that keys on it reads the same brain
 * .note = `repoPath` is where `rhx` looks up each rule's file — the repo root, never the
 *   actor dir the manifest sits in
 */
export const genBrainHooksAdapterViaDispatchManifest = (input: {
  adapter: BrainHooksAdapter;
  manifestPath: string;
  repoPath: string;
}): BrainHooksAdapter => {
  const { manifestPath, repoPath } = input;

  // the brain's own event words, which each rule names and reads back by
  const events = getAllBrainHookDispatchEventsOfAdapter({
    adapter: input.adapter,
  });

  /**
   * .what = the manifest's rules; an absent manifest holds none
   * .note = a read never writes: the one-time seed from the settings is its own step
   *   (`setBrainHookDispatchManifestMigratedFromSettings`), run before this adapter is handed out
   */
  const getRules = async (): Promise<BrainHookDispatchRule[]> =>
    (await getOneBrainHookDispatchManifest({ path: manifestPath }))?.rules ??
    [];

  /**
   * .what = every rule, as a declared hook
   */
  const getAllBrainHooks = async (): Promise<BrainHook[]> =>
    (await getRules()).flatMap((rule) => [
      asBrainHookOfBrainHookDispatchRule({ rule, events }),
    ]);

  /**
   * .what = upsert one rule: replace the rule of the same key in place, or append it
   * .why = in place keeps manifest order, which is the order the dispatcher merges stdout in
   */
  const upsert = async ({ hook }: { hook: BrainHook }): Promise<BrainHook> => {
    const rulesNext = asRulesWithRuleUpserted({
      rules: await getRules(),
      rule: getOneBrainHookDispatchRuleOfBrainHook({ hook, repoPath, events }),
      key: hook,
      events,
    });
    await setBrainHookDispatchManifest({
      path: manifestPath,
      rules: rulesNext,
    });
    return hook;
  };

  return {
    slug: input.adapter.slug,
    dao: {
      get: {
        async one(query) {
          const hooks = await getAllBrainHooks();
          return (
            hooks.find((hook) =>
              isBrainHookOfKey({ hook, key: query.by.unique }),
            ) ?? null
          );
        },
        async all(query) {
          const hooks = await getAllBrainHooks();
          return hooks.filter((hook) =>
            isBrainHookOfQuery({ hook, by: query?.by ?? null }),
          );
        },
      },
      set: {
        async findsert({ hook }) {
          const found = (await getRules()).some((rule) =>
            isRuleOfKey({ rule, key: hook, events }),
          );
          if (found) return hook;
          return upsert({ hook });
        },
        upsert,
      },
      async del(query) {
        const rules = await getRules();
        const rulesNext = rules.filter(
          (rule) => !isRuleOfKey({ rule, key: query.by.unique, events }),
        );
        if (rulesNext.length === rules.length) return;
        await setBrainHookDispatchManifest({
          path: manifestPath,
          rules: rulesNext,
        });
      },
    },
  };
};

/**
 * .what = the unique key of a hook
 */
type BrainHookKey = BrainHookUnique;

/**
 * .what = whether a hook carries a unique key
 */
const isBrainHookOfKey = (input: {
  hook: BrainHook;
  key: BrainHookKey;
}): boolean => isBrainHookOfUnique({ hook: input.hook, unique: input.key });

/**
 * .what = whether a rule is the hook of a unique key
 */
const isRuleOfKey = (input: {
  rule: BrainHookDispatchRule;
  key: BrainHookKey;
  events: BrainHookDispatchEvent[];
}): boolean =>
  isBrainHookOfKey({
    hook: asBrainHookOfBrainHookDispatchRule({
      rule: input.rule,
      events: input.events,
    }),
    key: input.key,
  });

/**
 * .what = whether a hook fits a dao `all` query: each field the query names must match
 */
const isBrainHookOfQuery = (input: {
  hook: BrainHook;
  by: Partial<BrainHookKey> | null;
}): boolean => {
  const by = input.by ?? {};
  if (by.author && input.hook.author !== by.author) return false;
  if (by.event && input.hook.event !== by.event) return false;
  if (by.command && input.hook.command !== by.command) return false;
  return true;
};

/**
 * .what = the rules with one rule upserted: the rule of the same key replaced in place, else
 *   appended
 */
const asRulesWithRuleUpserted = (input: {
  rules: BrainHookDispatchRule[];
  rule: BrainHookDispatchRule;
  key: BrainHookKey;
  events: BrainHookDispatchEvent[];
}): BrainHookDispatchRule[] => {
  const isPresent = input.rules.some((rule) =>
    isRuleOfKey({ rule, key: input.key, events: input.events }),
  );
  if (!isPresent) return [...input.rules, input.rule];
  return input.rules.flatMap((rule) => [
    isRuleOfKey({ rule, key: input.key, events: input.events })
      ? input.rule
      : rule,
  ]);
};
