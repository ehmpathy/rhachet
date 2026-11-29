import { asMechTrialRefusalWords } from './asMechTrialRefusalWords';

const BOUNDS = { cpu: 40, wall: 100 };

const TEST_CASES = [
  {
    description: 'a timeout names the timeout',
    given: {
      run: { cpu: 5, wall: 900, over: 'timeout' as const },
      bounds: BOUNDS,
    },
    expect: 'ran past its timeout',
  },
  {
    description: 'a wall over names the wall and its line',
    given: {
      run: { cpu: 5, wall: 600, over: 'wall' as const },
      bounds: BOUNDS,
    },
    expect: 'spent wall 600 ms against a line of 100',
  },
  {
    description: 'a cpu over names the cpu and its line',
    given: { run: { cpu: 90, wall: 95, over: 'cpu' as const }, bounds: BOUNDS },
    expect: 'spent cpu 90 ms against a line of 40',
  },
];

describe('asMechTrialRefusalWords', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asMechTrialRefusalWords(thisCase.given)).toEqual(thisCase.expect);
    }),
  );
});
