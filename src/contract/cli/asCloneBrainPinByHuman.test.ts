import { given, then } from 'test-fns';

import { asCloneBrainPinByHuman } from './asCloneBrainPinByHuman';

const TEST_CASES = [
  {
    description: 'a plain-shell author passes through',
    given: { by: 'human' },
    expect: { output: 'human' },
  },
  {
    description: 'a slug author passes through',
    given: { by: '@:director' },
    expect: { output: '@:director' },
  },
  {
    description: 'a slugless author is cut to its short serial',
    given: { by: '@:49b41f88-2b5b-4c50-b69e-b18d2d50dfda' },
    expect: { output: '@:49b41f88' },
  },
];

describe('asCloneBrainPinByHuman', () => {
  TEST_CASES.forEach((thisCase) =>
    given(thisCase.description, () => {
      then('it renders the human form', () => {
        expect(asCloneBrainPinByHuman(thisCase.given)).toEqual(
          thisCase.expect.output,
        );
      });
    }),
  );
});
