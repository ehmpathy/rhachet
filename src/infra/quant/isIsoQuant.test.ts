import { isIsoQuant } from './isIsoQuant';

const TEST_CASES = [
  { description: 'an amount of memory', given: 'MiB 256', expect: true },
  { description: 'a duration', given: 'PT5M', expect: false },
  { description: 'the unit after the number', given: '256 MiB', expect: false },
  { description: 'no text', given: 256, expect: false },
  { description: 'an empty text', given: '', expect: false },
  { description: 'null', given: null, expect: false },
];

describe('isIsoQuant', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, () => {
      expect(isIsoQuant(thisCase.given)).toEqual(thisCase.expect);
    });
});
