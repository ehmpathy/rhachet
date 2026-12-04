import { BRAIN_HOOK_EVENTS } from '@src/domain.objects/BrainHookEvent';
import {
  CLAUDE_EVENT_AFTER_OF_BRAIN_HOOK_EVENT,
  CLAUDE_EVENT_OF_BRAIN_HOOK_EVENT,
  BRAIN_HOOK_DISPATCH_MANIFEST_NAME,
  type BrainHookDispatchEvent,
} from '@src/domain.objects/BrainHookDispatchEvent';

/**
 * .what = the payload key each wired event's matcher reads, or null where claude applies no matcher
 * .why = `bin/hooks.dispatch.sh` runs every rule of a keyless event, whatever its matcher; a record
 *   over every `BrainHookDispatchEvent` makes a new event declare its key before it can be wired, and
 *   `constants.manifest-parity.integration.test.ts` goes red the day the bash key table differs
 */
export const BRAIN_HOOK_DISPATCH_MATCHER_KEY_OF_EVENT: Record<
  BrainHookDispatchEvent,
  string | null
> = {
  SessionStart: 'source',
  PreToolUse: 'tool_name',
  PostToolUse: 'tool_name',
  PermissionRequest: 'tool_name',
  UserPromptSubmit: null,
  Stop: null,
  StopFailure: null,
};

/**
 * .what = every claude event a manifest rule can name, in one fixed order
 * .why = each gets one dispatcher wire, rules or not, so a rule added after a seat starts rides a
 *   wire already in place
 * .note = each rhachet event's own event, then its after event where it has one
 */
export const BRAIN_HOOK_DISPATCH_EVENTS: BrainHookDispatchEvent[] =
  BRAIN_HOOK_EVENTS.flatMap((event) => {
    const eventAfter = CLAUDE_EVENT_AFTER_OF_BRAIN_HOOK_EVENT[event];
    return eventAfter
      ? [CLAUDE_EVENT_OF_BRAIN_HOOK_EVENT[event], eventAfter]
      : [CLAUDE_EVENT_OF_BRAIN_HOOK_EVENT[event]];
  });

/**
 * .what = the names the hook dispatcher is known by
 * .why = the sync writes them, the derive narrows them, and the dispatcher reads them; one
 *   declaration keeps the three in step
 *
 * .note = `manifest` sits in each actor's brain dir, beside `settings.of.repo.json`
 *   (define.brain-dir-layout-is-one-for-every-actor: every actor's dir holds one)
 * .note = `author` names no role, so no role's narrow or prune ever claims a dispatcher hook
 * .note = `bin` is reached through the repo's own node_modules, as `./node_modules/.bin/rhx` is
 * .note = `timeoutGraceSeconds` is how long a timed-out rule has after TERM before KILL, which no
 *   trap defers; it sits below `timeoutMarginSeconds`, so the dispatcher reaps a hung rule and
 *   still returns its verdicts before claude kills the dispatcher. `bin/hooks.dispatch.sh` holds
 *   the same value as `__rhx_dispatch_grace`
 * .note = `timeoutFloorSeconds` is the least rule timeout a wire covers; a wire's timeout is
 *   `max(floor, slowest rule) + margin`, so a later row within the floor moves no wire, and an
 *   event with no rows still holds a timeout. a rule slower than the floor moves its wire
 * .note = `envStopHeld` is the var the dispatcher exports as `1` on a Stop claude already held
 *   (`stop_hook_active`); a stop rule reads it to hold the first stop of a turn alone, so a fault
 *   the brain cannot cure never loops the seat. `bin/hooks.dispatch.sh` exports the same name, and
 *   `constants.manifest-parity.integration.test.ts` goes red the day the two differ
 */
export const BRAIN_HOOK_DISPATCH = {
  manifest: BRAIN_HOOK_DISPATCH_MANIFEST_NAME,
  author: 'rhachet/hooks.dispatch',
  bin: './node_modules/rhachet/bin/hooks.dispatch.sh',
  timeoutMarginSeconds: 5,
  timeoutGraceSeconds: 2,
  timeoutFloorSeconds: 60,
  envStopHeld: 'RHACHET_HOOKS_STOP_HELD',
} as const;

/**
 * .what = the shape of a matcher read as an exact list of tool names (`Bash|Write`, `Read,Edit`),
 *   never as a regex
 * .why = the sync's portability check and the dispatcher bash must agree
 *   on which matchers are lists; `bin/hooks.dispatch.sh` holds the same pattern, and
 *   `constants.manifest-parity.integration.test.ts` goes red the day the two differ
 */
export const BRAIN_HOOK_DISPATCH_MATCHER_LIST = /^[A-Za-z0-9_|,]+$/;

/**
 * .what = the flags `rhachet run` parses for itself (`src/contract/cli/invokeRun.ts`)
 * .why = a hook command that passes one of these past the skill name may be read by rhx, not the
 *   skill; the sync runs such a command as declared, never guessed at
 * .note = a copy of a table another file owns; `constants.route-parity.integration.test.ts`
 *   goes red the day the two differ
 */
export const BRAIN_HOOK_DISPATCH_RUN_FLAGS: string[] = [
  '--skill',
  '-s',
  '--init',
  '-i',
  '--repo',
  '--role',
  '-r',
  '--attempts',
  '--help',
  '-h',
];

/**
 * .what = the first words `bin/rhx` sends to a command of its own, never to a skill
 * .note = a copy of a table another file owns; `constants.route-parity.integration.test.ts`
 *   goes red the day the two differ
 */
export const BRAIN_HOOK_DISPATCH_RHX_SHORT_CIRCUITS: string[] = [
  'help',
  'list',
  'boot',
  'cost',
  'keyrack',
  'upgrade',
  'enroll',
  'actor',
  'clone',
  'init',
];
