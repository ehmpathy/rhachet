import { MalfunctionError } from 'helpful-errors';
import { getError } from 'test-fns';

import { DISPATCH_EVENTS_OF_CLAUDE_CODE } from '@src/.test/assets/dispatchEventsOfClaudeCode';

import { asBrainHookMomentOfBrainHookDispatchEvent } from './asBrainHookMomentOfBrainHookDispatchEvent';

const TEST_CASES = [
  { slug: 'SessionStart', moment: { event: 'onBoot', when: 'before' } },
  { slug: 'PreToolUse', moment: { event: 'onTool', when: 'before' } },
  { slug: 'PostToolUse', moment: { event: 'onTool', when: 'after' } },
  { slug: 'UserPromptSubmit', moment: { event: 'onTalk', when: 'before' } },
  { slug: 'Stop', moment: { event: 'onStop', when: 'before' } },
  { slug: 'StopFailure', moment: { event: 'onStop', when: 'after' } },
] as const;

describe('asBrainHookMomentOfBrainHookDispatchEvent', () => {
  TEST_CASES.forEach((thisCase) =>
    test(`reads ${thisCase.slug} back as ${thisCase.moment.event} ${thisCase.moment.when}`, () => {
      const moment = asBrainHookMomentOfBrainHookDispatchEvent({
        slug: thisCase.slug,
        events: DISPATCH_EVENTS_OF_CLAUDE_CODE,
      });
      expect({ event: moment.event, when: moment.when }).toEqual(
        thisCase.moment,
      );
    }),
  );

  test('refuses a slug the brain names no event for', async () => {
    const error = await getError(async () =>
      asBrainHookMomentOfBrainHookDispatchEvent({
        slug: 'Notification',
        events: DISPATCH_EVENTS_OF_CLAUDE_CODE,
      }),
    );
    expect(error).toBeInstanceOf(MalfunctionError);
    expect(error.message).toContain('names no dispatch event of this slug');
  });
});
