import { given, then, when } from 'test-fns';

import { asRuleCountsByEvent } from './asRuleCountsByEvent';
import { asRuleCountsUnwiredByEvent } from './asRuleCountsUnwiredByEvent';
import { HOOK_DISPATCH_EVENTS } from './constants';

describe('asRuleCountsByEvent', () => {
  given('[case1] rules of four events, interleaved', () => {
    const rules = [
      { event: 'SessionStart' },
      { event: 'PreToolUse' },
      { event: 'PreToolUse' },
      { event: 'Stop' },
      { event: 'PostToolUse' },
      { event: 'PreToolUse' },
      { event: 'SessionStart' },
    ];

    when('[t0] the counts are taken over every dispatch event', () => {
      then(
        'each wired event has its count, in the fixed event order, 0 where none',
        () => {
          expect(
            asRuleCountsByEvent({ rules, events: HOOK_DISPATCH_EVENTS }),
          ).toEqual([
            { event: 'SessionStart', rules: 2 },
            { event: 'PreToolUse', rules: 3 },
            { event: 'PostToolUse', rules: 1 },
            { event: 'PermissionRequest', rules: 0 },
            { event: 'UserPromptSubmit', rules: 0 },
            { event: 'Stop', rules: 1 },
            { event: 'StopFailure', rules: 0 },
          ]);
        },
      );

      then('no rule is unwired', () => {
        expect(
          asRuleCountsUnwiredByEvent({ rules, events: HOOK_DISPATCH_EVENTS }),
        ).toEqual([]);
      });
    });

    when(
      '[t1] the counts are taken over the four events an older adapter can place',
      () => {
        const events = [
          'SessionStart',
          'PreToolUse',
          'UserPromptSubmit',
          'Stop',
        ] as const;

        then('only those four are counted as wired', () => {
          expect(
            asRuleCountsByEvent({ rules, events: [...events] }),
          ).toEqual([
            { event: 'SessionStart', rules: 2 },
            { event: 'PreToolUse', rules: 3 },
            { event: 'UserPromptSubmit', rules: 0 },
            { event: 'Stop', rules: 1 },
          ]);
        });

        then('the PostToolUse rule is named as unwired, never dropped', () => {
          expect(
            asRuleCountsUnwiredByEvent({ rules, events: [...events] }),
          ).toEqual([{ event: 'PostToolUse', rules: 1 }]);
        });
      },
    );
  });

  given('[case2] an empty manifest', () => {
    when('[t0] the counts are taken', () => {
      then('every wired event reads 0', () => {
        expect(
          asRuleCountsByEvent({ rules: [], events: HOOK_DISPATCH_EVENTS }),
        ).toEqual(HOOK_DISPATCH_EVENTS.flatMap((event) => [{ event, rules: 0 }]));
      });
    });
  });

  given('[case3] no manifest', () => {
    when('[t0] the counts are taken', () => {
      then('there are none, as there is no wire', () => {
        expect(
          asRuleCountsByEvent({ rules: null, events: HOOK_DISPATCH_EVENTS }),
        ).toEqual([]);
        expect(
          asRuleCountsUnwiredByEvent({
            rules: null,
            events: HOOK_DISPATCH_EVENTS,
          }),
        ).toEqual([]);
      });
    });
  });
});
