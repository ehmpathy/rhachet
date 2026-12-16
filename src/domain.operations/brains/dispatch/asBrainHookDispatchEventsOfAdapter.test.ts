import { DISPATCH_SLUGS_OF_CLAUDE_CODE } from '@src/.test/assets/dispatchEventsOfClaudeCode';
import { genBrainHooksAdapterForClaudeCode } from '@src/_topublish/rhachet-brains-anthropic/src';
import { BrainHookMoment } from '@src/domain.objects/BrainHookMoment';

import { asBrainHookDispatchEventsOfAdapter } from './asBrainHookDispatchEventsOfAdapter';

describe('asBrainHookDispatchEventsOfAdapter', () => {
  test('an adapter that names no moments places the four base events, as every adapter always has', () => {
    expect(asBrainHookDispatchEventsOfAdapter({ adapter: {} })).toEqual([
      'SessionStart',
      'PreToolUse',
      'UserPromptSubmit',
      'Stop',
    ]);
  });

  test('the in-repo claude adapter places every dispatch event', () => {
    expect(
      asBrainHookDispatchEventsOfAdapter({
        adapter: genBrainHooksAdapterForClaudeCode({ repoPath: '/absent' }),
      }),
    ).toEqual(DISPATCH_SLUGS_OF_CLAUDE_CODE);
  });

  test('declared moments come back in the fixed dispatch order, whatever order they are named', () => {
    expect(
      asBrainHookDispatchEventsOfAdapter({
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
      asBrainHookDispatchEventsOfAdapter({
        adapter: {
          moments: [new BrainHookMoment({ event: 'onTalk', when: 'after' })],
        },
      }),
    ).toEqual([]);
  });
});
