import { asCloneSayDebugLogDay } from './asCloneSayDebugLogDay';

const TEST_CASES = [
  { filename: 'debug.2026-12-08.log', expected: '2026-12-08' },
  { filename: 'debug.2028-02-29.log', expected: '2028-02-29' },
  { filename: 'daemon.2026-12-08.log', expected: null },
  { filename: 'debug.notes.log', expected: null },
  { filename: 'debug.2026-12-08.log.bak', expected: null },
  { filename: 'debug.2026-12-8.log', expected: null },
  { filename: 'debug.2026-13-08.log', expected: null },
  { filename: 'debug.2026-02-30.log', expected: null },
  { filename: 'debug.2027-02-29.log', expected: null },
];

describe('asCloneSayDebugLogDay', () => {
  TEST_CASES.map((thisCase) =>
    test(`${thisCase.filename} → ${thisCase.expected}`, () => {
      expect(asCloneSayDebugLogDay({ filename: thisCase.filename })).toEqual(
        thisCase.expected,
      );
    }),
  );
});
