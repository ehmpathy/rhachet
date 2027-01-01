import { asBootGuardReportLines } from './asBootGuardReportLines';

const TEST_CASES = [
  {
    description: 'the default budget → the figure alone',
    given: { created: { role: 'any', tokens: 5_000 } },
    expect: [
      '🧢 .agent/repo=.this/role=any',
      '   └─ + boot.yml  budget.tokens = 5_000',
    ],
  },
  {
    description: 'a budget above the default → why, and that it can go down',
    given: { created: { role: 'tuner', tokens: 12_000 } },
    expect: [
      '🧢 .agent/repo=.this/role=tuner',
      '   └─ + boot.yml  budget.tokens = 12_000, what it weighs now. lower it as you trim',
    ],
  },
];

describe('asBootGuardReportLines', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, () => {
      expect(asBootGuardReportLines(thisCase.given)).toEqual(thisCase.expect);
    });
});
