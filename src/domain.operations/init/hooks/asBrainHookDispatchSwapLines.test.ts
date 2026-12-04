import { asBrainHookDispatchSwapLines } from './asBrainHookDispatchSwapLines';

const genSwap = (
  input: Partial<
    Parameters<typeof asBrainHookDispatchSwapLines>[0]['swaps'][number]
  >,
) => ({
  brain: 'anthropic/claude/code',
  rules: 12,
  rulesByEvent: [
    { event: 'SessionStart', rules: 3 },
    { event: 'PreToolUse', rules: 7 },
    { event: 'UserPromptSubmit', rules: 1 },
    { event: 'Stop', rules: 1 },
  ],
  rulesUnwired: [],
  manifestPathRel: '.claude/hooks.dispatch.manifest',
  dispatchers: 4,
  dispatchersSet: 4,
  dispatchersTakenBack: 0,
  roleHooksTakenBack: 0,
  ...input,
});

const TEST_CASES = [
  {
    description: 'a first sync on a fresh repo names the shape it wrote',
    given: { swaps: [genSwap({})] },
  },
  {
    description: 'a migration names the role hooks that left the settings',
    given: { swaps: [genSwap({ roleHooksTakenBack: 16 })] },
  },
  {
    description: 'two brains each get a branch',
    given: {
      swaps: [
        genSwap({
          brain: 'anthropic/claude/code',
          rules: 1,
          rulesByEvent: [
            { event: 'SessionStart', rules: 0 },
            { event: 'PreToolUse', rules: 1 },
            { event: 'UserPromptSubmit', rules: 0 },
            { event: 'Stop', rules: 0 },
          ],
        }),
        genSwap({ brain: 'anomaly/opencode', roleHooksTakenBack: 1 }),
      ],
    },
  },
  {
    description: 'an empty manifest still names a dispatcher per event',
    given: {
      swaps: [
        genSwap({
          rules: 0,
          rulesByEvent: [
            { event: 'SessionStart', rules: 0 },
            { event: 'PreToolUse', rules: 0 },
            { event: 'UserPromptSubmit', rules: 0 },
            { event: 'Stop', rules: 0 },
          ],
        }),
      ],
    },
  },
];

describe('asBrainHookDispatchSwapLines', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      const lines = asBrainHookDispatchSwapLines(thisCase.given);
      expect(lines[0]).toEqual('🪝 hook dispatchers set');
      expect(lines.join('\n')).toMatchSnapshot();
    }),
  );

  test('a brain whose manifest is gone names the dispatchers it took back', () => {
    // the swap `setBrainHookDispatchersViaAdapter` returns for `rules: null` over four wires in place
    const lines = asBrainHookDispatchSwapLines({
      swaps: [
        genSwap({
          rules: 0,
          rulesByEvent: [],
          dispatchers: 0,
          dispatchersSet: 0,
          dispatchersTakenBack: 4,
          roleHooksTakenBack: 0,
        }),
      ],
    });
    expect(lines[0]).toEqual('🪝 hook dispatchers set');
    expect(lines.join('\n')).toMatchSnapshot();
  });

  test('a brain whose adapter cannot place an event names its rules as unsupported, on every sync', () => {
    // an older supplier adapter places the four base events; a PostToolUse rule has no wire
    const lines = asBrainHookDispatchSwapLines({
      swaps: [
        genSwap({
          dispatchersSet: 0,
          roleHooksTakenBack: 0,
          rulesUnwired: [
            { event: 'PostToolUse', rules: 2 },
            { event: 'StopFailure', rules: 1 },
          ],
        }),
      ],
    });
    expect(lines[0]).toEqual('🪝 hook dispatchers set');
    expect(lines.join('\n')).toContain('🟡 3 rules unsupported');
    expect(lines.join('\n')).toContain('PostToolUse = 2 rules');
    expect(lines.join('\n')).toMatchSnapshot();
  });

  test('a re-sync with dispatchers in place and no role hook to move prints naught', () => {
    expect(
      asBrainHookDispatchSwapLines({
        swaps: [genSwap({ dispatchersSet: 0, roleHooksTakenBack: 0 })],
      }),
    ).toEqual([]);
  });
});
