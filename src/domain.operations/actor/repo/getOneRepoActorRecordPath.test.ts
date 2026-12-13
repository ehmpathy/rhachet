import { getOneRepoActorRecordPath } from './getOneRepoActorRecordPath';

const TEST_CASES = [
  {
    description: 'the record sits in the repo actor dir, named actor.json',
    repoPath: '/repo',
    expected: '/repo/.agent/.actors/actor.via.repo=ambient/actor.json',
  },
  {
    description: 'a repo path with a trailing slash yields the same path',
    repoPath: '/repo/',
    expected: '/repo/.agent/.actors/actor.via.repo=ambient/actor.json',
  },
];

describe('getOneRepoActorRecordPath', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(getOneRepoActorRecordPath({ repoPath: thisCase.repoPath })).toEqual(
        thisCase.expected,
      );
    }),
  );
});
