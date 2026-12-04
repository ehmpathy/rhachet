import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { getError } from 'test-fns';

import { DISPATCH_EVENTS_OF_CLAUDE_CODE } from '@src/.test/assets/dispatchEventsOfClaudeCode';
import type { BrainHookEvent } from '@src/domain.objects/BrainHookEvent';

import { asBrainHookDispatchEventOfBrainHookMoment } from './asBrainHookDispatchEventOfBrainHookMoment';
import { asBrainHookMomentOfBrainHookDispatchEvent } from './asBrainHookMomentOfBrainHookDispatchEvent';

const TEST_CASES: Array<{
  hook: BrainHookEvent;
  when: 'before' | 'after' | null;
  slug: string;
}> = [
  { hook: 'onBoot', when: null, slug: 'SessionStart' },
  { hook: 'onTool', when: null, slug: 'PreToolUse' },
  { hook: 'onTool', when: 'before', slug: 'PreToolUse' },
  { hook: 'onTool', when: 'after', slug: 'PostToolUse' },
  { hook: 'onTalk', when: null, slug: 'UserPromptSubmit' },
  { hook: 'onStop', when: null, slug: 'Stop' },
  { hook: 'onStop', when: 'after', slug: 'StopFailure' },
];

describe('asBrainHookDispatchEventOfBrainHookMoment', () => {
  TEST_CASES.forEach((thisCase) =>
    test(`places ${thisCase.hook} (when ${thisCase.when}) under ${thisCase.slug}`, () => {
      expect(
        asBrainHookDispatchEventOfBrainHookMoment({
          event: thisCase.hook,
          when: thisCase.when,
          events: DISPATCH_EVENTS_OF_CLAUDE_CODE,
        }).slug,
      ).toEqual(thisCase.slug);
    }),
  );

  test('refuses a before moment the brain names no event for', async () => {
    const error = await getError(async () =>
      asBrainHookDispatchEventOfBrainHookMoment({
        event: 'onNever' as never,
        when: null,
        events: DISPATCH_EVENTS_OF_CLAUDE_CODE,
      }),
    );
    expect(error).toBeInstanceOf(MalfunctionError);
    expect(error.message).toContain('names no dispatch event');
  });

  const AFTERLESS: BrainHookEvent[] = ['onBoot', 'onTalk'];
  AFTERLESS.forEach((hook) =>
    test(`refuses an after ${hook} hook, and names the fix`, async () => {
      const error = await getError(async () =>
        asBrainHookDispatchEventOfBrainHookMoment({
          event: hook,
          when: 'after',
          events: DISPATCH_EVENTS_OF_CLAUDE_CODE,
        }),
      );
      expect(error).toBeInstanceOf(ConstraintError);
      expect(error.message).toContain('no after moment');
      expect(error.message).toContain("drop `when: 'after'`");
    }),
  );

  test('reads only the events it is given, so a brain with fewer events has no after moment', async () => {
    const error = await getError(async () =>
      asBrainHookDispatchEventOfBrainHookMoment({
        event: 'onTool',
        when: 'after',
        events: DISPATCH_EVENTS_OF_CLAUDE_CODE.filter(
          (event) => event.moment.when === 'before',
        ),
      }),
    );
    expect(error).toBeInstanceOf(ConstraintError);
  });

  test('round trip: moment → event → moment is the identity for every case', () => {
    TEST_CASES.forEach(({ hook, when }) => {
      const event = asBrainHookDispatchEventOfBrainHookMoment({
        event: hook,
        when,
        events: DISPATCH_EVENTS_OF_CLAUDE_CODE,
      });
      const moment = asBrainHookMomentOfBrainHookDispatchEvent({
        slug: event.slug,
        events: DISPATCH_EVENTS_OF_CLAUDE_CODE,
      });
      expect({ event: moment.event, when: moment.when }).toEqual({
        event: hook,
        when: when ?? 'before',
      });
    });
  });
});
