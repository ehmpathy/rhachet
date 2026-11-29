import type { HookDispatchEvent } from '@src/domain.objects/HookDispatchEvent';
import type { HookDispatchRule } from '@src/domain.objects/HookDispatchRule';

import { asHookDispatcherCommand } from './asHookDispatcherCommand';
import { asHookDispatcherTimeoutSeconds } from './asHookDispatcherTimeoutSeconds';

/**
 * .what = the one dispatcher hook per claude event a manifest needs
 * .why = a rule added after a seat starts fires on its next event with no settings write
 *
 * .note = every event in `events`, matcher `*`; the dispatcher filters each rule by its own matcher
 * .note = `events` is what the brain can place (`asHookDispatchEventsOfAdapter`), in
 *   `HOOK_DISPATCH_EVENTS` order; a brain whose settings rhachet writes direct passes them all
 * .note = `rules: null` = no manifest = no wires; `rules: []` = empty manifest = every wire
 * .note = timeout = max(floor, slowest rule) + margin
 */
export const asHookDispatchersOfRules = (input: {
  rules: HookDispatchRule[] | null;
  events: HookDispatchEvent[];
  manifestPathRel: string;
}): Array<{
  event: HookDispatchEvent;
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
    timeoutSeconds: asHookDispatcherTimeoutSeconds({ rules, event }),
    command: asHookDispatcherCommand({
      manifestPathRel: input.manifestPathRel,
      event,
    }),
  }));
};
