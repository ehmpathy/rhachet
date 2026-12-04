import type { BrainHookDispatchRule } from '@src/domain.objects/BrainHookDispatchRule';

/**
 * .what = each event whose rules no dispatcher reaches, with its rule count
 * .why = a rule on an event its brain cannot place would never run; the sync names it, so the
 *   gap is loud and never a silent drop
 *
 * .note = only events that have rules; an event with no rules and no wire is no gap
 */
export const asRuleCountsUnwiredByEvent = (input: {
  rules: Pick<BrainHookDispatchRule, 'event'>[] | null;
  events: string[];
}): Array<{ event: string; rules: number }> => {
  // no manifest, no rule to strand
  if (!input.rules) return [];
  const rules = input.rules;

  // each event named by a rule, in first-seen order, that no wire reaches
  const eventsStranded = [
    ...new Set(rules.flatMap((rule) => rule.event)),
  ].filter((event) => !input.events.includes(event));
  return eventsStranded.flatMap((event) => [
    { event, rules: rules.filter((rule) => rule.event === event).length },
  ]);
};
