import { asIsoTimeStamp } from 'iso-time';

import { isMechLedgerDayFileOfRange } from './isMechLedgerDayFileOfRange';

const RANGE = {
  since: asIsoTimeStamp('2026-11-27T22:00:00Z'),
  until: asIsoTimeStamp('2026-11-28T03:00:00Z'),
};

const TEST_CASES = [
  {
    description: 'the day of the range start is spanned',
    given: { name: '2026-11-27.jsonl' },
    expect: true,
  },
  {
    description: 'the day of the range end is spanned',
    given: { name: '2026-11-28.jsonl' },
    expect: true,
  },
  {
    description: 'a day before the range is not spanned',
    given: { name: '2026-11-26.jsonl' },
    expect: false,
  },
  {
    description: 'a day after the range is not spanned',
    given: { name: '2026-11-29.jsonl' },
    expect: false,
  },
  {
    description: 'a file with no day name is no day file',
    given: { name: 'notes.jsonl' },
    expect: false,
  },
  {
    description: 'a day name with another extension is no day file',
    given: { name: '2026-11-27.json' },
    expect: false,
  },
];

describe('isMechLedgerDayFileOfRange', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(
        isMechLedgerDayFileOfRange({ name: thisCase.given.name, range: RANGE }),
      ).toEqual(thisCase.expect);
    }),
  );
});
