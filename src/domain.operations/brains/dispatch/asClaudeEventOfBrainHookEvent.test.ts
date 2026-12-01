import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { getError } from 'test-fns';

import type { BrainHookEvent } from '@src/domain.objects/BrainHookEvent';

import { asBrainHookEventOfClaudeEvent } from './asBrainHookEventOfClaudeEvent';
import { asClaudeEventOfBrainHookEvent } from './asClaudeEventOfBrainHookEvent';
import { HOOK_DISPATCH_EVENTS } from './constants';

const TEST_CASES: Array<{
  hook: BrainHookEvent;
  when: 'before' | 'after' | null;
  claude: string;
}> = [
  { hook: 'onBoot', when: null, claude: 'SessionStart' },
  { hook: 'onTool', when: null, claude: 'PreToolUse' },
  { hook: 'onTool', when: 'before', claude: 'PreToolUse' },
  { hook: 'onTool', when: 'after', claude: 'PostToolUse' },
  { hook: 'onPermission', when: null, claude: 'PermissionRequest' },
  { hook: 'onTalk', when: null, claude: 'UserPromptSubmit' },
  { hook: 'onStop', when: null, claude: 'Stop' },
  { hook: 'onStop', when: 'after', claude: 'StopFailure' },
];

describe('asClaudeEventOfBrainHookEvent', () => {
  TEST_CASES.map((thisCase) =>
    test(`places ${thisCase.hook} (when ${thisCase.when}) under ${thisCase.claude}`, () => {
      expect(
        asClaudeEventOfBrainHookEvent({
          event: thisCase.hook,
          when: thisCase.when,
        }),
      ).toEqual(thisCase.claude);
    }),
  );

  test('refuses an event no claude event fits', async () => {
    const error = await getError(async () =>
      asClaudeEventOfBrainHookEvent({ event: 'onNever' as never, when: null }),
    );
    expect(error).toBeInstanceOf(MalfunctionError);
    expect(error.message).toContain('no claude event');
  });

  const AFTERLESS: BrainHookEvent[] = ['onBoot', 'onPermission', 'onTalk'];
  AFTERLESS.map((hook) =>
    test(`refuses an after ${hook} hook, and names the fix`, async () => {
      const error = await getError(async () =>
        asClaudeEventOfBrainHookEvent({ event: hook, when: 'after' }),
      );
      expect(error).toBeInstanceOf(ConstraintError);
      expect(error.message).toContain('no after moment');
      expect(error.message).toContain("drop `when: 'after'`");
    }),
  );

  test('every event it places is one the dispatcher wires', () => {
    TEST_CASES.map(({ hook, when }) =>
      expect(HOOK_DISPATCH_EVENTS).toContain(
        asClaudeEventOfBrainHookEvent({ event: hook, when }),
      ),
    );
  });
});

describe('asBrainHookEventOfClaudeEvent', () => {
  TEST_CASES.map((thisCase) =>
    test(`reads ${thisCase.claude} back as ${thisCase.hook}`, () => {
      expect(asBrainHookEventOfClaudeEvent({ event: thisCase.claude })).toEqual(
        thisCase.hook,
      );
    }),
  );

  test('round trip: hook → claude → hook is the identity for every event and moment', () => {
    TEST_CASES.map(({ hook, when }) =>
      expect(
        asBrainHookEventOfClaudeEvent({
          event: asClaudeEventOfBrainHookEvent({ event: hook, when }),
        }),
      ).toEqual(hook),
    );
  });

  test('refuses a claude event no hook event fits', async () => {
    const error = await getError(async () =>
      asBrainHookEventOfClaudeEvent({ event: 'Notification' }),
    );
    expect(error).toBeInstanceOf(MalfunctionError);
    expect(error.message).toContain('no hook event');
  });
});
