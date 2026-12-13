import { isRepoActorRecordUncurated } from './isRepoActorRecordUncurated';

const TEST_CASES = [
  {
    description: 'an absent record is never uncurated',
    given: { record: null },
    expect: { output: false },
  },
  {
    description: 'a record with no `rolesCurated: true` is uncurated',
    given: { record: { rolesCurated: false } },
    expect: { output: true },
  },
  {
    description: 'a record with `rolesCurated: true` is current',
    given: { record: { rolesCurated: true } },
    expect: { output: false },
  },
];

describe('isRepoActorRecordUncurated', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(isRepoActorRecordUncurated(thisCase.given)).toEqual(
        thisCase.expect.output,
      );
    }),
  );
});
