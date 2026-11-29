import type { BrainHookEvent } from '@src/domain.objects/BrainHookEvent';

/**
 * .what = the file name of the hook dispatch manifest, in each actor's brain dir
 * .why = dispatch writes it and the `roles mech` verbs read it; a shared name keeps either
 *   domain out of the other's internals
 */
export const HOOK_DISPATCH_MANIFEST_NAME = 'hooks.dispatch.manifest';

/**
 * .what = every claude event a dispatcher is wired on, as a closed set
 * .why = the matcher key table is a record over this set, so an event cannot be wired until it
 *   declares the key its matcher reads
 */
export type HookDispatchEvent =
  | 'SessionStart'
  | 'PreToolUse'
  | 'PostToolUse'
  | 'PermissionRequest'
  | 'UserPromptSubmit'
  | 'Stop'
  | 'StopFailure';

/**
 * .what = the claude hook event each rhachet hook event lands under, as the claude adapter places it
 * .note = this is the event of a hook with no `filter.when`, or `when: 'before'`; an `after` hook
 *   lands under `CLAUDE_EVENT_AFTER_OF_BRAIN_HOOK_EVENT`
 */
export const CLAUDE_EVENT_OF_BRAIN_HOOK_EVENT: Record<
  BrainHookEvent,
  HookDispatchEvent
> = {
  onBoot: 'SessionStart',
  onTool: 'PreToolUse',
  onPermission: 'PermissionRequest',
  onTalk: 'UserPromptSubmit',
  onStop: 'Stop',
};

/**
 * .what = the claude hook event a `filter.when: 'after'` hook lands under, or null where its event
 *   has no after moment
 * .why = an after-hook on PreToolUse would run before the tool; on PostToolUse it runs after it.
 *   an `onStop` after-hook fires when the turn ends on an api error (StopFailure), never on Stop
 */
export const CLAUDE_EVENT_AFTER_OF_BRAIN_HOOK_EVENT: Record<
  BrainHookEvent,
  HookDispatchEvent | null
> = {
  onBoot: null,
  onTool: 'PostToolUse',
  onPermission: null,
  onTalk: null,
  onStop: 'StopFailure',
};
