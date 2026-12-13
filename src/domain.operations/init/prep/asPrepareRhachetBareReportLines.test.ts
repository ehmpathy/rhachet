import { asPrepareRhachetBareReportLines } from './asPrepareRhachetBareReportLines';

const TEST_CASES = [
  {
    description: 'an updated entry reports the bare command it became',
    given: {
      effect: 'UPDATED' as const,
      command: {
        before: 'rhachet init --roles mechanic',
        after: 'rhachet init',
      },
    },
    expect: {
      output: [
        '📦 persist prepare entries...',
        '   ↻ [updated] scripts["prepare:rhachet"]',
        '      └─ rhachet init',
      ],
    },
  },
  {
    description: 'an entry already bare reports naught',
    given: {
      effect: 'FOUND' as const,
      command: { before: 'rhachet init', after: 'rhachet init' },
    },
    expect: { output: null },
  },
  {
    description: 'an absent entry reports naught',
    given: { effect: 'ABSENT' as const, command: null },
    expect: { output: null },
  },
];

describe('asPrepareRhachetBareReportLines', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(asPrepareRhachetBareReportLines(thisCase.given)).toEqual(
        thisCase.expect.output,
      );
    }),
  );
});
