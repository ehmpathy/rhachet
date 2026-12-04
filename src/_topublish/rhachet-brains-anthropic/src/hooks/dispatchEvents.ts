import { BrainHookDispatchEvent } from '@src/domain.objects/BrainHookDispatchEvent';
import { BrainHookMoment } from '@src/domain.objects/BrainHookMoment';

/**
 * .what = every claude code event a hook dispatcher wires on, with the moment each carries and
 *   the payload key its matcher reads
 * .why = these names and keys are claude code's; the supplier declares them, so rhachet core
 *   names no claude event
 *
 * .note = an after hook lands on claude's after event: onTool after → PostToolUse, onStop after
 *   → StopFailure (the turn ended on an api error), never on the event it follows
 * .note = `bin/hooks.dispatch.sh` reads the same keys; `constants.manifest-parity` goes red the
 *   day the two differ
 */
export const CLAUDE_CODE_BRAIN_HOOK_DISPATCH_EVENTS: BrainHookDispatchEvent[] =
  [
    new BrainHookDispatchEvent({
      slug: 'SessionStart',
      moment: new BrainHookMoment({ event: 'onBoot', when: 'before' }),
      matcherKey: 'source',
    }),
    new BrainHookDispatchEvent({
      slug: 'PreToolUse',
      moment: new BrainHookMoment({ event: 'onTool', when: 'before' }),
      matcherKey: 'tool_name',
    }),
    new BrainHookDispatchEvent({
      slug: 'PostToolUse',
      moment: new BrainHookMoment({ event: 'onTool', when: 'after' }),
      matcherKey: 'tool_name',
    }),
    new BrainHookDispatchEvent({
      slug: 'UserPromptSubmit',
      moment: new BrainHookMoment({ event: 'onTalk', when: 'before' }),
      matcherKey: null,
    }),
    new BrainHookDispatchEvent({
      slug: 'Stop',
      moment: new BrainHookMoment({ event: 'onStop', when: 'before' }),
      matcherKey: null,
    }),
    new BrainHookDispatchEvent({
      slug: 'StopFailure',
      moment: new BrainHookMoment({ event: 'onStop', when: 'after' }),
      matcherKey: null,
    }),
  ];
