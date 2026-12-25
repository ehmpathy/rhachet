import { genSampleCloneBrainPin } from '@src/.test/assets/genSampleCloneBrainPin';

import { asCloneBrainPinOutcome } from './asCloneBrainPinOutcome';
import { isCloneBrainPinOutcomeWritten } from './isCloneBrainPinOutcomeWritten';

const pinOpus = genSampleCloneBrainPin({ choice: 'opus' });

const TEST_CASES = [
  {
    description: 'no --pin leaves the pin alone',
    given: { pinFlag: false, pinPrior: null, choice: 'opus' },
    expect: { outcome: { outcome: 'none' }, written: false },
  },
  {
    description: '--pin on an unpinned seat writes the first pin',
    given: { pinFlag: true, pinPrior: null, choice: 'opus' },
    expect: { outcome: { outcome: 'held' }, written: true },
  },
  {
    description: '--pin to the same choice keeps the prior pin, unwritten',
    given: { pinFlag: true, pinPrior: pinOpus, choice: 'opus' },
    expect: {
      outcome: { outcome: 'unchanged', prior: pinOpus },
      written: false,
    },
  },
  {
    description: '--pin to another choice moves the pin',
    given: { pinFlag: true, pinPrior: pinOpus, choice: 'haiku' },
    expect: { outcome: { outcome: 'moved', prior: pinOpus }, written: true },
  },
] as const;

describe('asCloneBrainPinOutcome', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const outcome = asCloneBrainPinOutcome(thisCase.given);
      expect(outcome).toEqual(thisCase.expect.outcome);
      expect(isCloneBrainPinOutcomeWritten({ pinOutcome: outcome })).toEqual(
        thisCase.expect.written,
      );
    }),
  );
});
