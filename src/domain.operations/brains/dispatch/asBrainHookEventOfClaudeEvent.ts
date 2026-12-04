import { MalfunctionError } from 'helpful-errors';

import {
  BRAIN_HOOK_EVENTS,
  type BrainHookEvent,
} from '@src/domain.objects/BrainHookEvent';
import {
  CLAUDE_EVENT_AFTER_OF_BRAIN_HOOK_EVENT,
  CLAUDE_EVENT_OF_BRAIN_HOOK_EVENT,
} from '@src/domain.objects/BrainHookDispatchEvent';

/**
 * .what = the rhachet hook event a claude hook event reads back as
 * .why = a manifest rule names its claude event; the sync diffs in rhachet's own events
 *
 * .note = an after event reads back as its own rhachet event (PostToolUse → onTool,
 *   StopFailure → onStop); the rule's `when` field carries the `after`
 */
export const asBrainHookEventOfClaudeEvent = (input: {
  event: string;
}): BrainHookEvent => {
  const found = BRAIN_HOOK_EVENTS.find(
    (event) =>
      CLAUDE_EVENT_OF_BRAIN_HOOK_EVENT[event] === input.event ||
      CLAUDE_EVENT_AFTER_OF_BRAIN_HOOK_EVENT[event] === input.event,
  );
  if (!found)
    throw new MalfunctionError('claude event has no hook event', {
      event: input.event,
    });
  return found;
};
