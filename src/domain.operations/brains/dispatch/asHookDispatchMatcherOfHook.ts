import type { BrainHook } from '@src/domain.objects/BrainHook';

import { HOOK_DISPATCH_BOOT_SUFFIXES } from './constants';
import { getAllBootWordsOfHookFilter } from './getAllBootWordsOfHookFilter';

/**
 * .what = the matcher that a hook's rule has in the manifest
 * .why = a role names a boot as `SessionStart` or `PostCompact`, and claude names it in the payload's
 *   `source`: `startup`, `resume`, `clear`, or `compact`. a rule with the role's word alone fits no payload,
 *   so its hook would never run. the rule has the role's words, and then what claude says for them
 *
 * .note = `asHookFilterWhatOfRule` reads the role's words back, so a sync finds the hook unchanged
 * .note = `PreCompact` alone gets none: that boot has no wire till the claude supplier can write one
 */
export const asHookDispatchMatcherOfHook = (input: {
  hook: Pick<BrainHook, 'event' | 'filter'>;
}): string => {
  const what = input.hook.filter?.what ?? '*';
  if (input.hook.event !== 'onBoot' || what === '*') return what;
  const words = getAllBootWordsOfHookFilter({ what });
  if (words.includes('SessionStart'))
    return `${what}${HOOK_DISPATCH_BOOT_SUFFIXES.SessionStart}`;
  if (words.includes('PostCompact'))
    return `${what}${HOOK_DISPATCH_BOOT_SUFFIXES.PostCompact}`;
  return what;
};
