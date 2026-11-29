import { asMechTrialMeasureOfSpawn } from './asMechTrialMeasureOfSpawn';

const TEST_CASES = [
  {
    description: 'sums the user and sys of the children line',
    given: {
      stdout: 'rc=0\n0m0.010s 0m0.002s\n0m1.250s 0m0.250s\n',
      signal: null,
    },
    expect: { cpu: 1500, isTimeout: false },
  },
  {
    description: 'reads minutes, and a comma as the decimal mark',
    given: {
      stdout: 'rc=0\n0m0,000s 0m0,000s\n1m2,003s 0m0,000s\n',
      signal: null,
    },
    expect: { cpu: 62003, isTimeout: false },
  },
  {
    description: 'an exit of 124 (timeout) is a cut',
    given: {
      stdout: 'rc=124\n0m0.000s 0m0.000s\n0m0.100s 0m0.000s\n',
      signal: null,
    },
    expect: { cpu: 100, isTimeout: true },
  },
  {
    description: 'an exit of 143 (TERM) is a cut',
    given: {
      stdout: 'rc=143\n0m0.000s 0m0.000s\n0m0.000s 0m0.000s\n',
      signal: null,
    },
    expect: { cpu: 0, isTimeout: true },
  },
  {
    description: 'an exit of 1 is no cut',
    given: {
      stdout: 'rc=1\n0m0.000s 0m0.000s\n0m0.020s 0m0.000s\n',
      signal: null,
    },
    expect: { cpu: 20, isTimeout: false },
  },
  {
    description: 'a signal ends the run as a cut, even with no output',
    given: { stdout: null, signal: 'SIGTERM' },
    expect: { cpu: 0, isTimeout: true },
  },
  {
    description: 'an empty output reads as no cpu and no cut',
    given: { stdout: '', signal: null },
    expect: { cpu: 0, isTimeout: false },
  },
];

describe('asMechTrialMeasureOfSpawn', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asMechTrialMeasureOfSpawn(thisCase.given)).toEqual(
        thisCase.expect,
      );
    }),
  );
});
