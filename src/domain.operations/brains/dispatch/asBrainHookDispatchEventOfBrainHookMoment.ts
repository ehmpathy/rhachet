import { ConstraintError, MalfunctionError } from 'helpful-errors';

import type { BrainHookDispatchEvent } from '@src/domain.objects/BrainHookDispatchEvent';
import type { BrainHookEvent } from '@src/domain.objects/BrainHookEvent';

/**
 * .what = the brain event a hook moment lands on, from the brain's own dispatch events
 * .why = the dispatcher runs per brain event; a rule must sit under the event the brain fires it on
 *
 * .note = any `when` but `after` is the before moment, as a hook with no `filter.when` fires; a
 *   malformed `when` is refused by the manifest line check, which names the field
 * .note = an after moment the brain does not name is the hook author's to fix; a before moment
 *   it does not name is the supplier's
 */
export const asBrainHookDispatchEventOfBrainHookMoment = (input: {
  event: BrainHookEvent;
  when: 'before' | 'after' | null;
  events: BrainHookDispatchEvent[];
}): BrainHookDispatchEvent => {
  const when = input.when === 'after' ? 'after' : 'before';
  const found = input.events.find(
    (event) => event.moment.event === input.event && event.moment.when === when,
  );
  if (found) return found;

  // an after moment the brain lacks: the hook declares a moment no event carries
  if (when === 'after')
    throw new ConstraintError(`a ${input.event} hook has no after moment`, {
      event: input.event,
      when,
      hint: `drop \`when: 'after'\` from the ${input.event} hook; this brain has no after moment for it`,
    });

  // a before moment the brain lacks: its supplier declared too few events
  throw new MalfunctionError(
    'the brain names no dispatch event for a hook moment',
    {
      event: input.event,
      when,
      slugs: input.events.flatMap((event) => [event.slug]),
    },
  );
};
