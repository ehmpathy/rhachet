import { given, then, when } from 'test-fns';

import { asAwsSsoDeviceAskWaitLine } from './asAwsSsoDeviceAskWaitLine';

const TEST_CASES = [
  {
    description: 'a wait of a part of a second rounds up, never to zero',
    given: { wait: { milliseconds: 100 } },
    expected: '   │  ├─ ⏳ asks aws again in 1s, at the pace aws set',
  },
  {
    description: 'a wait of several seconds rounds up to the whole second',
    given: { wait: { milliseconds: 4_200 } },
    expected: '   │  ├─ ⏳ asks aws again in 5s, at the pace aws set',
  },
] as const;

describe('asAwsSsoDeviceAskWaitLine', () => {
  TEST_CASES.forEach((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the line is cast', () => {
        then('it names the wait in whole seconds', () => {
          expect(
            asAwsSsoDeviceAskWaitLine({
              wait: thisCase.given.wait,
              indent: '   │  ',
            }),
          ).toEqual(thisCase.expected);
        });
      });
    }),
  );
});
