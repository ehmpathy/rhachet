import { asBootGuardReportLines } from './asBootGuardReportLines';

// .note = a run that created no budget has no case here: `created` can't be absent by its type, and the one caller
//   asks once per budget it created, so none was created → never asked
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
      const lines = asBootGuardReportLines(thisCase.given);
      expect(lines).toEqual(thisCase.expect);
      expect(lines.join('\n')).toMatchSnapshot();
    });
});
