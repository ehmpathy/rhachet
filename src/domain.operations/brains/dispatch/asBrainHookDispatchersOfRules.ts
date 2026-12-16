import type { BrainHookDispatchRule } from '@src/domain.objects/BrainHookDispatchRule';

import { asBrainHookDispatcherCommand } from './asBrainHookDispatcherCommand';
import { asBrainHookDispatcherTimeoutSeconds } from './asBrainHookDispatcherTimeoutSeconds';

/**
 * .what = the one dispatcher hook per brain event a manifest needs
 * .why = a rule added after a seat starts fires on its next event with no settings write
 *
 * .note = every event slug in `events`, matcher `*`; the dispatcher filters each rule by its own
 *   matcher
 * .note = `events` is what the brain can place (`asBrainHookDispatchEventsOfAdapter`), in the
 *   order its supplier declares; a brain whose settings rhachet writes direct passes them all
 * .note = `rules: null` = no manifest = no wires; `rules: []` = empty manifest = every wire
 * .note = timeout = max(floor, slowest rule) + margin
 */
export const asBrainHookDispatchersOfRules = (input: {
  rules: BrainHookDispatchRule[] | null;
  events: string[];
  manifestPathRel: string;
}): Array<{
  event: string;
  matcher: string;
  timeoutSeconds: number;
  command: string;
}> => {
  // no manifest, no wire
  if (!input.rules) return [];
  const rules = input.rules;

  // one wire per placeable event, rules or not
  return input.events.map((event) => ({
    event,
    matcher: '*',
    timeoutSeconds: asBrainHookDispatcherTimeoutSeconds({ rules, event }),
    command: asBrainHookDispatcherCommand({
      manifestPathRel: input.manifestPathRel,
      event,
    }),
  }));
};
