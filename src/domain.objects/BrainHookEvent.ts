/**
 * .what = event types that trigger brain hooks
 * .why = defines the lifecycle moments where hooks can execute
 *
 * .note = maps to brain-specific events:
 *   - onBoot → SessionStart (claudecode), session.created (opencode)
 *   - onTool → PreToolUse/PostToolUse (claudecode), tool.execute.before/after (opencode)
 *   - onStop → Stop (claudecode), session.idle (opencode)
 *   - onTalk → UserPromptSubmit (claudecode), chat.message (opencode)
 *   - onPermission → PermissionRequest (claudecode); opencode has no such moment
 * .note = `filter.when: 'after'` moves onTool to PostToolUse and onStop to StopFailure (claudecode)
 */
export type BrainHookEvent =
  | 'onBoot'
  | 'onTool'
  | 'onPermission'
  | 'onStop'
  | 'onTalk';

/**
 * .what = every rhachet hook event, as a list typed without a cast
 */
export const BRAIN_HOOK_EVENTS: BrainHookEvent[] = [
  'onBoot',
  'onTool',
  'onPermission',
  'onTalk',
  'onStop',
];
