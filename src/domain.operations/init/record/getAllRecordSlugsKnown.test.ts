import { getAllRecordSlugsKnown } from './getAllRecordSlugsKnown';

const TEST_CASES = [
  {
    description: 'a whole install knows the .this and installed slugs alone',
    given: {
      slugsThis: ['any'],
      slugsInstalled: ['mechanic'],
      slugsRecorded: ['any', 'mechanic', 'gone'],
      hasPackageErrors: false,
    },
    expect: { output: ['any', 'mechanic'] },
  },
  {
    description:
      'a broken install also knows each recorded slug, so none drops',
    given: {
      slugsThis: ['any'],
      slugsInstalled: [],
      slugsRecorded: ['any', 'mechanic'],
      hasPackageErrors: true,
    },
    expect: { output: ['any', 'any', 'mechanic'] },
  },
];

describe('getAllRecordSlugsKnown', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(getAllRecordSlugsKnown(thisCase.given)).toEqual(
        thisCase.expect.output,
      );
    }),
  );
});
