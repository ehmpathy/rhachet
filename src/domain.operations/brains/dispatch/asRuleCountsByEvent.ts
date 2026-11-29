import type { HookDispatchEvent } from '@src/domain.objects/HookDispatchEvent';
import type { HookDispatchRule } from '@src/domain.objects/HookDispatchRule';

/**
 * .what = each wired claude event's rule count, `0` where the event has none
 * .why = the sync report shows which event has how many rules behind its one dispatcher, so a
 *   human sees where the rules went; a leaf per wire keeps the count of leaves equal to the count
 *   of dispatchers
 *
 * .note = the events match `asHookDispatchersOfRules`: none for `rules: null` (no manifest), else
 *   every event in `events`
 */
export const asRuleCountsByEvent = (input: {
  rules: Pick<HookDispatchRule, 'event'>[] | null;
  events: HookDispatchEvent[];
}): Array<{ event: string; rules: number }> => {
  // no manifest, no wire to count
  if (!input.rules) return [];
  const rules = input.rules;

  // one leaf per wired event, rules or not
  return input.events.map((event) => ({
    event,
    rules: rules.filter((rule) => rule.event === event).length,
  }));
};
