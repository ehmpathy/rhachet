import { isRepoActorRecordLegacy } from './isRepoActorRecordLegacy';

const TEST_CASES = [
  {
    description: 'an absent record is never legacy',
    given: { record: null },
    expect: { output: false },
  },
  {
    description: 'a record with no curated mark is legacy',
    given: { record: { rolesCurated: false } },
    expect: { output: true },
  },
  {
    description: 'a record with the curated mark is current',
    given: { record: { rolesCurated: true } },
    expect: { output: false },
  },
];

describe('isRepoActorRecordLegacy', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(isRepoActorRecordLegacy(thisCase.given)).toEqual(
        thisCase.expect.output,
      );
    }),
  );
});
