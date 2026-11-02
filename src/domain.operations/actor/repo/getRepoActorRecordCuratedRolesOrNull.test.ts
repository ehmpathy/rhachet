import { given, then } from 'test-fns';

import { getRepoActorRecordCuratedRolesOrNull } from './getRepoActorRecordCuratedRolesOrNull';

const TEST_CASES: Array<{
  description: string;
  given: Parameters<typeof getRepoActorRecordCuratedRolesOrNull>[0];
  expected: string[] | null;
}> = [
  {
    description: 'an absent record curates none',
    given: { record: null },
    expected: null,
  },
  {
    description: 'a legacy record curates none',
    given: { record: { roles: ['any', 'lens'], rolesCurated: false } },
    expected: null,
  },
  {
    description: 'a curated record curates its roles',
    given: { record: { roles: ['any', 'mechanic'], rolesCurated: true } },
    expected: ['any', 'mechanic'],
  },
];

describe('getRepoActorRecordCuratedRolesOrNull', () => {
  TEST_CASES.forEach((thisCase, index) =>
    given(`[case${index + 1}] ${thisCase.description}`, () => {
      then('it returns the curated roles, or null', () => {
        expect(getRepoActorRecordCuratedRolesOrNull(thisCase.given)).toEqual(
          thisCase.expected,
        );
      });
    }),
  );
});
