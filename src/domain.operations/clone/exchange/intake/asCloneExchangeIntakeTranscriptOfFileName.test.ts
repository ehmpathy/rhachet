import { asCloneExchangeIntakeTranscriptOfFileName } from './asCloneExchangeIntakeTranscriptOfFileName';

const TEST_CASES = [
  {
    description: 'the extension is cut from a transcript file name',
    given: { name: 'abc-123.jsonl' },
    expect: { transcript: 'abc-123' },
  },
  {
    description: 'a name that is only the extension has no transcript id',
    given: { name: '.jsonl' },
    expect: { transcript: '' },
  },
];

describe('asCloneExchangeIntakeTranscriptOfFileName', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asCloneExchangeIntakeTranscriptOfFileName(thisCase.given)).toEqual(
        thisCase.expect.transcript,
      );
    }),
  );
});
