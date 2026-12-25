import { given, then } from 'test-fns';

import { genSampleCloneBrainPin } from '@src/.test/assets/genSampleCloneBrainPin';

import { asCloneBrainPinLeftBehind } from './asCloneBrainPinLeftBehind';

const TEST_CASES = [
  {
    description: 'a rebind of a pinned seat names the pin left behind',
    given: { isRebound: true, pinPrior: genSampleCloneBrainPin() },
    expect: { output: { choice: 'opus' } },
  },
  {
    description: 'a rebind of an unpinned seat leaves none',
    given: { isRebound: true, pinPrior: null },
    expect: { output: null },
  },
  {
    description: 'a fresh seat leaves none, even with a pin found by slug',
    given: { isRebound: false, pinPrior: genSampleCloneBrainPin() },
    expect: { output: null },
  },
];

describe('asCloneBrainPinLeftBehind', () => {
  for (const thisCase of TEST_CASES)
    given(thisCase.description, () => {
      then('it returns the expected field', () => {
        expect(asCloneBrainPinLeftBehind(thisCase.given)).toEqual(
          thisCase.expect.output,
        );
      });
    });
});
