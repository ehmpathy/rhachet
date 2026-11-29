import { asMechTrialRunOfMeasure } from './asMechTrialRunOfMeasure';

const BASELINE = { cpu: 10, wall: 20 };
const BOUNDS = { cpu: 50, wall: 100 };

const TEST_CASES = [
  {
    description:
      'a run within both lines is over on naught, net of the baseline',
    given: {
      measured: { cpu: 40, wall: 70, isTimeout: false },
      bounds: BOUNDS,
      isBoxLoaded: false,
    },
    expect: { cpu: 30, wall: 50, over: null },
  },
  {
    description: 'a run below the baseline nets to zero, never negative',
    given: {
      measured: { cpu: 5, wall: 10, isTimeout: false },
      bounds: BOUNDS,
      isBoxLoaded: false,
    },
    expect: { cpu: 0, wall: 0, over: null },
  },
  {
    description: 'a timeout is over first, whatever it spent',
    given: {
      measured: { cpu: 11, wall: 21, isTimeout: true },
      bounds: BOUNDS,
      isBoxLoaded: false,
    },
    expect: { cpu: 1, wall: 1, over: 'timeout' },
  },
  {
    description:
      'a run past its cpu line is over on cpu, before wall is judged',
    given: {
      measured: { cpu: 61, wall: 9999, isTimeout: false },
      bounds: BOUNDS,
      isBoxLoaded: false,
    },
    expect: { cpu: 51, wall: 9979, over: 'cpu' },
  },
  {
    description: 'a run past its wall line on a quiet box is over on wall',
    given: {
      measured: { cpu: 20, wall: 121, isTimeout: false },
      bounds: BOUNDS,
      isBoxLoaded: false,
    },
    expect: { cpu: 10, wall: 101, over: 'wall' },
  },
  {
    description: 'a run past its wall line on a loaded box is excused',
    given: {
      measured: { cpu: 20, wall: 121, isTimeout: false },
      bounds: BOUNDS,
      isBoxLoaded: true,
    },
    expect: { cpu: 10, wall: 101, over: null },
  },
  {
    description:
      'a run past 5 times its wall line is over even on a loaded box',
    given: {
      measured: { cpu: 20, wall: 521, isTimeout: false },
      bounds: BOUNDS,
      isBoxLoaded: true,
    },
    expect: { cpu: 10, wall: 501, over: 'wall' },
  },
  {
    description: 'a line with no bounds is over only on a timeout',
    given: {
      measured: { cpu: 9999, wall: 9999, isTimeout: false },
      bounds: { cpu: null, wall: null },
      isBoxLoaded: false,
    },
    expect: { cpu: 9989, wall: 9979, over: null },
  },
];

describe('asMechTrialRunOfMeasure', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(
        asMechTrialRunOfMeasure({ ...thisCase.given, baseline: BASELINE }),
      ).toEqual(thisCase.expect);
    }),
  );
});
