import { DISPATCH_SLUGS_OF_CLAUDE_CODE } from '@src/.test/assets/dispatchEventsOfClaudeCode';
import { genSampleBrainHookDispatchRule } from '@src/.test/assets/genSampleBrainHookDispatchRule';

import { asBrainHookDispatchersOfRules } from './asBrainHookDispatchersOfRules';
import { BRAIN_HOOK_DISPATCH } from './constants';

const MANIFEST_PATH =
  '.agent/.actors/actor.via.slug=demo/brain/.claude/hooks.dispatch.manifest';

// a rule with sane defaults; each case overrides what it tests
const genRule = genSampleBrainHookDispatchRule;

// every mapped event, wired whole
const WHOLE = [
  { event: 'SessionStart', matcher: '*' },
  { event: 'PreToolUse', matcher: '*' },
  { event: 'PostToolUse', matcher: '*' },
  { event: 'UserPromptSubmit', matcher: '*' },
  { event: 'Stop', matcher: '*' },
  { event: 'StopFailure', matcher: '*' },
];

const TEST_CASES = [
  {
    description: 'one Bash rule still yields a `*` wire on every mapped event',
    rules: [genRule({ event: 'PreToolUse', matcher: 'Bash' })],
    expected: WHOLE,
  },
  {
    description: 'many rules of one event yield one dispatcher for it',
    rules: [
      genRule({ event: 'Stop', matcher: '*' }),
      genRule({ event: 'Stop', matcher: '*', command: 'echo two' }),
      genRule({ event: 'Stop', matcher: '*', command: 'echo three' }),
    ],
    expected: WHOLE,
  },
  {
    description:
      'events come back in one fixed order, whatever order the rows hold',
    rules: [
      genRule({ event: 'Stop' }),
      genRule({ event: 'SessionStart' }),
      genRule({ event: 'PreToolUse' }),
    ],
    expected: WHOLE,
  },
  {
    description:
      'matchers of rows never narrow the wire: a list, a comma list, a regex',
    rules: [
      genRule({ matcher: 'Bash' }),
      genRule({ matcher: 'Write,Edit' }),
      genRule({ matcher: 'mcp__.*' }),
    ],
    expected: WHOLE,
  },
  {
    description: 'an empty manifest still wires every mapped event',
    rules: [],
    expected: WHOLE,
  },
  {
    description: 'no manifest yields no dispatchers',
    rules: null,
    expected: [],
  },
  {
    description:
      'only the declared dispatch events are wired, whatever event a rule names',
    rules: [genRule({ event: 'Notification' })],
    expected: WHOLE,
  },
] as const;

describe('asBrainHookDispatchersOfRules', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      const dispatchers = asBrainHookDispatchersOfRules({
        rules: thisCase.rules === null ? null : [...thisCase.rules],
        events: DISPATCH_SLUGS_OF_CLAUDE_CODE,
        manifestPathRel: MANIFEST_PATH,
      });
      expect(
        dispatchers.map(({ event, matcher }) => ({ event, matcher })),
      ).toEqual(thisCase.expected);
    }),
  );

  describe('the wire holds naught a later row could move', () => {
    test('a row added for a tool no row named before leaves every dispatcher as it was', () => {
      const before = asBrainHookDispatchersOfRules({
        rules: [genRule({ matcher: 'Bash', timeoutSeconds: 15 })],
        events: DISPATCH_SLUGS_OF_CLAUDE_CODE,
        manifestPathRel: MANIFEST_PATH,
      });
      const after = asBrainHookDispatchersOfRules({
        rules: [
          genRule({ matcher: 'Bash', timeoutSeconds: 15 }),
          genRule({
            matcher: 'Agent',
            timeoutSeconds: 30,
            command: 'echo agent',
          }),
        ],
        events: DISPATCH_SLUGS_OF_CLAUDE_CODE,
        manifestPathRel: MANIFEST_PATH,
      });
      expect(after).toEqual(before);
    });

    test('a row added on an event no row held before leaves every dispatcher as it was', () => {
      const before = asBrainHookDispatchersOfRules({
        rules: [genRule({ event: 'PreToolUse' })],
        events: DISPATCH_SLUGS_OF_CLAUDE_CODE,
        manifestPathRel: MANIFEST_PATH,
      });
      const after = asBrainHookDispatchersOfRules({
        rules: [
          genRule({ event: 'PreToolUse' }),
          genRule({ event: 'UserPromptSubmit', command: 'echo remind' }),
        ],
        events: DISPATCH_SLUGS_OF_CLAUDE_CODE,
        manifestPathRel: MANIFEST_PATH,
      });
      expect(after).toEqual(before);
    });
  });

  describe('timeout', () => {
    test('sits at the floor by the margin, when every rule is faster', () => {
      const [dispatcher] = asBrainHookDispatchersOfRules({
        rules: [genRule({ event: 'SessionStart', timeoutSeconds: 10 })],
        events: DISPATCH_SLUGS_OF_CLAUDE_CODE,
        manifestPathRel: MANIFEST_PATH,
      });
      expect(dispatcher!.timeoutSeconds).toEqual(
        BRAIN_HOOK_DISPATCH.timeoutFloorSeconds +
          BRAIN_HOOK_DISPATCH.timeoutMarginSeconds,
      );
    });

    test('sits at the floor by the margin, on an event with no rows', () => {
      const dispatchers = asBrainHookDispatchersOfRules({
        rules: [],
        events: DISPATCH_SLUGS_OF_CLAUDE_CODE,
        manifestPathRel: MANIFEST_PATH,
      });
      expect(dispatchers.map((d) => d.timeoutSeconds)).toEqual(
        dispatchers.map(
          () =>
            BRAIN_HOOK_DISPATCH.timeoutFloorSeconds +
            BRAIN_HOOK_DISPATCH.timeoutMarginSeconds,
        ),
      );
    });

    test('sits above the slowest rule by the margin, when one is slower than the floor', () => {
      const [dispatcher] = asBrainHookDispatchersOfRules({
        rules: [
          genRule({ event: 'SessionStart', timeoutSeconds: 10 }),
          genRule({ event: 'SessionStart', timeoutSeconds: 90 }),
          genRule({ event: 'SessionStart', timeoutSeconds: 30 }),
        ],
        events: DISPATCH_SLUGS_OF_CLAUDE_CODE,
        manifestPathRel: MANIFEST_PATH,
      });
      expect(dispatcher!.timeoutSeconds).toEqual(
        90 + BRAIN_HOOK_DISPATCH.timeoutMarginSeconds,
      );
    });

    test('is per event, not shared across events', () => {
      const dispatchers = asBrainHookDispatchersOfRules({
        rules: [
          genRule({ event: 'Stop', timeoutSeconds: 10 }),
          genRule({ event: 'SessionStart', timeoutSeconds: 120 }),
        ],
        events: DISPATCH_SLUGS_OF_CLAUDE_CODE,
        manifestPathRel: MANIFEST_PATH,
      });
      expect(
        dispatchers.map(({ event, timeoutSeconds }) => ({
          event,
          timeoutSeconds,
        })),
      ).toEqual(
        WHOLE.map(({ event }) => ({
          event,
          timeoutSeconds:
            event === 'SessionStart'
              ? 120 + BRAIN_HOOK_DISPATCH.timeoutMarginSeconds
              : BRAIN_HOOK_DISPATCH.timeoutFloorSeconds +
                BRAIN_HOOK_DISPATCH.timeoutMarginSeconds,
        })),
      );
    });
  });

  describe('command', () => {
    test('runs the dispatcher bin on the manifest and the event', () => {
      const dispatchers = asBrainHookDispatchersOfRules({
        rules: [],
        events: DISPATCH_SLUGS_OF_CLAUDE_CODE,
        manifestPathRel: MANIFEST_PATH,
      });
      expect(dispatchers.map((d) => d.command)).toEqual([
        `bash ${BRAIN_HOOK_DISPATCH.bin} ${MANIFEST_PATH} SessionStart`,
        `bash ${BRAIN_HOOK_DISPATCH.bin} ${MANIFEST_PATH} PreToolUse`,
        `bash ${BRAIN_HOOK_DISPATCH.bin} ${MANIFEST_PATH} PostToolUse`,
        `bash ${BRAIN_HOOK_DISPATCH.bin} ${MANIFEST_PATH} UserPromptSubmit`,
        `bash ${BRAIN_HOOK_DISPATCH.bin} ${MANIFEST_PATH} Stop`,
        `bash ${BRAIN_HOOK_DISPATCH.bin} ${MANIFEST_PATH} StopFailure`,
      ]);
    });
  });

  test('is deterministic: the same rules yield the same dispatchers', () => {
    const rules = [
      genRule({ matcher: 'Bash', timeoutSeconds: 15 }),
      genRule({ event: 'Stop' }),
    ];
    const once = asBrainHookDispatchersOfRules({
      rules,
      events: DISPATCH_SLUGS_OF_CLAUDE_CODE,
      manifestPathRel: MANIFEST_PATH,
    });
    const twice = asBrainHookDispatchersOfRules({
      rules,
      events: DISPATCH_SLUGS_OF_CLAUDE_CODE,
      manifestPathRel: MANIFEST_PATH,
    });
    expect(twice).toEqual(once);
  });
});
