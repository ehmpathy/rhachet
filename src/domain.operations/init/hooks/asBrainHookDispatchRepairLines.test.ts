import { asBrainHookDispatchRepairLines } from './asBrainHookDispatchRepairLines';

const TEST_CASES = [
  {
    description: 'one brain whose manifest held one corrupt row',
    given: {
      repairs: [
        {
          brain: 'anthropic/claude/code',
          manifestPathRel: '.claude/hooks.dispatch.manifest',
          linesDropped: 1,
        },
      ],
    },
  },
  {
    description: 'two brains, each rewritten past corrupt rows',
    given: {
      repairs: [
        {
          brain: 'anthropic/claude/code',
          manifestPathRel: '.claude/hooks.dispatch.manifest',
          linesDropped: 3,
        },
        {
          brain: 'anthropic/claude/code',
          manifestPathRel:
            '.agent/.actors/actor.via.slug=x/brain/.claude/hooks.dispatch.manifest',
          linesDropped: 1,
        },
      ],
    },
  },
];

describe('asBrainHookDispatchRepairLines', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      const lines = asBrainHookDispatchRepairLines(thisCase.given);
      expect(lines[0]).toEqual(
        '🪝 hook dispatch manifest rewritten past corrupt rows',
      );
      expect(lines.join('\n')).toMatchSnapshot();
    }),
  );

  test('no repair prints naught', () => {
    expect(asBrainHookDispatchRepairLines({ repairs: [] })).toEqual([]);
  });
});
