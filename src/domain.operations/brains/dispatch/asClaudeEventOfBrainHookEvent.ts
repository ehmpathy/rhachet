import { ConstraintError, MalfunctionError } from 'helpful-errors';

import type { BrainHookEvent } from '@src/domain.objects/BrainHookEvent';
import {
  CLAUDE_EVENT_AFTER_OF_BRAIN_HOOK_EVENT,
  CLAUDE_EVENT_OF_BRAIN_HOOK_EVENT,
  type BrainHookDispatchEvent,
} from '@src/domain.objects/BrainHookDispatchEvent';

/**
 * .what = the claude hook event a rhachet hook event lands under, as the claude adapter places it
 * .why = the dispatcher runs per claude event; a rule must sit under the event claude fires it on
 *
 * .note = `when: 'after'` moves onTool to PostToolUse and onStop to StopFailure, so an after-hook
 *   runs after its moment, never before it
 */
export const asClaudeEventOfBrainHookEvent = (input: {
  event: BrainHookEvent;
  when: 'before' | 'after' | null;
}): BrainHookDispatchEvent => {
  // an after-hook lands on its event's after moment, where one exists
  if (input.when === 'after') {
    const foundAfter = CLAUDE_EVENT_AFTER_OF_BRAIN_HOOK_EVENT[input.event];
    if (foundAfter === undefined)
      throw new MalfunctionError('hook event has no claude event', {
        event: input.event,
      });
    if (!foundAfter)
      throw new ConstraintError(`a ${input.event} hook has no after moment`, {
        event: input.event,
        when: input.when,
        hint: `drop \`when: 'after'\` from the ${input.event} hook; only onTool and onStop have an after moment`,
      });
    return foundAfter;
  }

  // else, the event's own moment
  const found = CLAUDE_EVENT_OF_BRAIN_HOOK_EVENT[input.event];
  if (!found)
    throw new MalfunctionError('hook event has no claude event', {
      event: input.event,
    });
  return found;
};
