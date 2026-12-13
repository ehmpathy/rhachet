import { isBrainSupported } from './isBrainSupported';

const TEST_CASES = [
  { description: 'claude is supported', brain: 'claude', expected: true },
  {
    description: 'claude-code is supported',
    brain: 'claude-code',
    expected: true,
  },
  {
    description: 'the repl slug is supported',
    brain: 'anthropic/claude/code',
    expected: true,
  },
  { description: 'codex is not supported', brain: 'codex', expected: false },
];

describe('isBrainSupported', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(isBrainSupported({ brain: thisCase.brain })).toEqual(
        thisCase.expected,
      );
    }),
  );
});
