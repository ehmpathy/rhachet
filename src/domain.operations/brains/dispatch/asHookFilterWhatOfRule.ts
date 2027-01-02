import type { HookDispatchRule } from '@src/domain.objects/HookDispatchRule';

import { asHookDispatchMatcherOfHook } from './asHookDispatchMatcherOfHook';
import {
  CLAUDE_EVENT_OF_BRAIN_HOOK_EVENT,
  HOOK_DISPATCH_BOOT_SUFFIXES,
} from './constants';

/**
 * .what = the `filter.what` a role declared, from its rule: the inverse of `asHookDispatchMatcherOfHook`
 * .why = the sync compares a rule to what the role declares, and must find a boot hook unchanged
 *
 * .note = a rule of an older rhachet has the role's word alone. it reads back as it is, so the derive that
 *   each sync ends with writes it whole
 */
export const asHookFilterWhatOfRule = (input: {
  rule: Pick<HookDispatchRule, 'event' | 'matcher'>;
}): string => {
  const { event, matcher } = input.rule;
  if (event !== CLAUDE_EVENT_OF_BRAIN_HOOK_EVENT.onBoot) return matcher;
  const suffix = Object.values(HOOK_DISPATCH_BOOT_SUFFIXES).find((one) =>
    matcher.endsWith(one),
  );
  if (!suffix) return matcher;

  // a suffix is ours only where the rest is what would be given it
  const what = matcher.slice(0, -suffix.length);
  const again = asHookDispatchMatcherOfHook({
    hook: { event: 'onBoot', filter: { what } },
  });
  return again === matcher ? what : matcher;
};
