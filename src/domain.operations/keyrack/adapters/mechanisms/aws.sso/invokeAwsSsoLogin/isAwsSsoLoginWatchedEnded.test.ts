import { isAwsSsoLoginWatchedEnded } from './isAwsSsoLoginWatchedEnded';

const TEST_CASES = [
  {
    description: 'a poller spawned here, exit seen, has ended',
    given: { isSpawnedHere: true, exitSeen: true, isPollerAlive: true },
    expect: true,
  },
  {
    description:
      'a poller spawned here, no exit yet, runs on even if its pid reads dead',
    given: { isSpawnedHere: true, exitSeen: false, isPollerAlive: false },
    expect: false,
  },
  {
    description: 'a peer poller whose pid no longer answers has ended',
    given: { isSpawnedHere: false, exitSeen: false, isPollerAlive: false },
    expect: true,
  },
  {
    description: 'a peer poller whose pid answers runs on',
    given: { isSpawnedHere: false, exitSeen: false, isPollerAlive: true },
    expect: false,
  },
];

describe('isAwsSsoLoginWatchedEnded', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(isAwsSsoLoginWatchedEnded(thisCase.given)).toEqual(
        thisCase.expect,
      );
    }),
  );
});
