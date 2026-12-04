import { genBrainHooksAdapterForClaudeCode } from '@src/_topublish/rhachet-brains-anthropic/src';
import { BrainHookMoment } from '@src/domain.objects/BrainHookMoment';

import { asHookDispatchEventsOfAdapter } from './asHookDispatchEventsOfAdapter';
import { HOOK_DISPATCH_EVENTS } from './constants';

describe('asHookDispatchEventsOfAdapter', () => {
  test('an adapter that names no moments places the four base events, as every adapter always has', () => {
    expect(asHookDispatchEventsOfAdapter({ adapter: {} })).toEqual([
      'SessionStart',
      'PreToolUse',
      'UserPromptSubmit',
      'Stop',
    ]);
  });

  test('the in-repo claude adapter places every dispatch event', () => {
    expect(
      asHookDispatchEventsOfAdapter({
        adapter: genBrainHooksAdapterForClaudeCode({ repoPath: '/absent' }),
      }),
    ).toEqual(HOOK_DISPATCH_EVENTS);
  });

  test('declared moments come back in the fixed dispatch order, whatever order they are named', () => {
    expect(
      asHookDispatchEventsOfAdapter({
        adapter: {
          moments: [
            new BrainHookMoment({ event: 'onStop', when: 'after' }),
            new BrainHookMoment({ event: 'onTool', when: 'after' }),
            new BrainHookMoment({ event: 'onBoot', when: 'before' }),
          ],
        },
      }),
    ).toEqual(['SessionStart', 'PostToolUse', 'StopFailure']);
  });

  test('an after moment on an event that has none places naught', () => {
    expect(
      asHookDispatchEventsOfAdapter({
        adapter: {
          moments: [new BrainHookMoment({ event: 'onTalk', when: 'after' })],
        },
      }),
    ).toEqual([]);
  });
});
