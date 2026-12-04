import { isAwsSsoLoginApproved } from './isAwsSsoLoginApproved';

const SUCCESS =
  'Successfully logged into Start URL: https://example.awsapps.com/start\n';

const TEST_CASES = [
  {
    description: 'a poller spawned here that exits 0 is approved',
    given: { isSpawnedHere: true, exitCode: 0, output: '' },
    expect: true,
  },
  {
    description:
      'a poller spawned here that exits non-zero is not approved, whatever its log says',
    given: { isSpawnedHere: true, exitCode: 1, output: SUCCESS },
    expect: false,
  },
  {
    description: 'a poller spawned here with no exit code is not approved',
    given: { isSpawnedHere: true, exitCode: null, output: SUCCESS },
    expect: false,
  },
  {
    description: 'a peer poller whose log holds the success line is approved',
    given: { isSpawnedHere: false, exitCode: null, output: SUCCESS },
    expect: true,
  },
  {
    description:
      'a peer poller whose log lacks the success line is not approved',
    given: {
      isSpawnedHere: false,
      exitCode: null,
      output: 'Then enter the code:\n',
    },
    expect: false,
  },
];

describe('isAwsSsoLoginApproved', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(isAwsSsoLoginApproved(thisCase.given)).toEqual(thisCase.expect);
    }),
  );
});
