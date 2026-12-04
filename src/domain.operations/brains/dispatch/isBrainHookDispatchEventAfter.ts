import { CLAUDE_EVENT_AFTER_OF_BRAIN_HOOK_EVENT } from '@src/domain.objects/BrainHookDispatchEvent';

/**
 * .what = whether a claude event is the after moment of a rhachet event (PostToolUse, StopFailure)
 * .why = a dispatcher on an after event is written as an after-hook, so the brain's adapter places
 *   it under that event and not the before one
 */
export const isBrainHookDispatchEventAfter = (input: { event: string }): boolean =>
  Object.values(CLAUDE_EVENT_AFTER_OF_BRAIN_HOOK_EVENT).some(
    (eventAfter) => eventAfter === input.event,
  );
