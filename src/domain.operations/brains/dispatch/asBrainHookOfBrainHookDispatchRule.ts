import { BrainHook } from '@src/domain.objects/BrainHook';
import type { BrainHookDispatchEvent } from '@src/domain.objects/BrainHookDispatchEvent';
import type { BrainHookDispatchRule } from '@src/domain.objects/BrainHookDispatchRule';
import { BrainHookFilter } from '@src/domain.objects/BrainHookFilter';

import { asBrainHookMomentOfBrainHookDispatchEvent } from './asBrainHookMomentOfBrainHookDispatchEvent';

/**
 * .what = the declared hook a manifest rule reads back as
 * .why = the sync diffs declared hooks against what it finds; a rule reads back as the brain's
 *   adapter read a settings hook back — timeout in seconds, a `*` matcher as no filter — so a
 *   re-sync of an unchanged role finds every hook unchanged
 *
 * .note = `when` reads back too, so a hook declared `when: 'after'` diffs as unchanged
 * .note = `events` is the brain's whole vocabulary (`getAllBrainHookDispatchEventsOfAdapter`), so
 *   a rule on an event the adapter cannot place still reads back
 */
export const asBrainHookOfBrainHookDispatchRule = (input: {
  rule: BrainHookDispatchRule;
  events: BrainHookDispatchEvent[];
}): BrainHook => {
  const { rule } = input;
  const moment = asBrainHookMomentOfBrainHookDispatchEvent({
    slug: rule.event,
    events: input.events,
  });
  const hasFilter = rule.matcher !== '*' || rule.when !== null;
  return new BrainHook({
    author: rule.author,
    event: moment.event,
    command: rule.command,
    timeout: { seconds: rule.timeoutSeconds },
    ...(hasFilter && {
      filter: new BrainHookFilter({
        what: rule.matcher,
        ...(rule.when && { when: rule.when }),
      }),
    }),
  });
};
