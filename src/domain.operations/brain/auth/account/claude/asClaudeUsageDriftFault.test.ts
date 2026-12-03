import { asClaudeUsageDriftFault } from './asClaudeUsageDriftFault';

const TEST_CASES = [
  {
    description: 'names the reason and every key the reply held',
    given: {
      reason: 'claude usage reply lacks a window key (seven_day)',
      keys: ['five_hour', 'extra_usage'],
    },
    expect: {
      kind: 'drift',
      detail:
        'claude usage reply lacks a window key (seven_day); keys = five_hour,extra_usage',
    },
  },
  {
    description: 'a reply with no keys reads keys = none',
    given: { reason: 'claude usage reply is not an object', keys: [] },
    expect: {
      kind: 'drift',
      detail: 'claude usage reply is not an object; keys = none',
    },
  },
];

describe('asClaudeUsageDriftFault', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(asClaudeUsageDriftFault({ drift: thisCase.given })).toEqual(
        thisCase.expect,
      );
    }),
  );
});
