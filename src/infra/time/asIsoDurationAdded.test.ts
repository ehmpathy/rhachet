import { toMilliseconds } from 'iso-time';

import { asIsoDurationAdded } from './asIsoDurationAdded';

const TEST_CASES = [
  { description: 'two of one unit', of: 'PT2S', and: 'PT3S', ms: 5_000 },
  { description: 'two that carry over', of: 'PT50S', and: 'PT20S', ms: 70_000 },
  { description: 'a part of a second', of: 'PT0.25S', and: 'PT1S', ms: 1_250 },
  { description: 'none added', of: 'PT0S', and: 'PT1M', ms: 60_000 },
] as const;

describe('asIsoDurationAdded', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, () => {
      const sum = asIsoDurationAdded({ of: thisCase.of, and: thisCase.and });
      expect(toMilliseconds(sum)).toEqual(thisCase.ms);
    });
});
