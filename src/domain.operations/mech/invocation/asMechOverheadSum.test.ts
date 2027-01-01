import type { IsoDuration } from 'iso-time';
import { given, then, when } from 'test-fns';

import type { MechOverhead } from '@src/domain.objects/mech/MechInvocationRecord';

import { asMechOverheadSum } from './asMechOverheadSum';

const asOverhead = (input: {
  cpu: IsoDuration;
  ram: number;
}): MechOverhead => ({
  time: { cpu: input.cpu },
  iron: { ram: { size: { max: `B ${input.ram}` } } },
});

describe('asMechOverheadSum', () => {
  given('[case1] the cost of a first program, and none before it', () => {
    when('[t0] it is summed', () => {
      then('it is that cost, as it was', () => {
        const b = asOverhead({ cpu: 'PT0.25S', ram: 1000 });
        expect(asMechOverheadSum({ a: null, b })).toEqual(b);
      });
    });
  });

  given('[case2] the cost of two programs', () => {
    const TEST_CASES = [
      {
        description: 'the cpu of both, and the ram of the larger: the first',
        a: asOverhead({ cpu: 'PT0.5S', ram: 9000 }),
        b: asOverhead({ cpu: 'PT0.25S', ram: 4000 }),
        expect: asOverhead({ cpu: 'PT0.75S', ram: 9000 }),
      },
      {
        description: 'the cpu of both, and the ram of the larger: the second',
        a: asOverhead({ cpu: 'PT1S', ram: 2000 }),
        b: asOverhead({ cpu: 'PT1.5S', ram: 8000 }),
        expect: asOverhead({ cpu: 'PT2.5S', ram: 8000 }),
      },
      {
        description: 'no cpu in either, and the same ram',
        a: asOverhead({ cpu: 'PT0S', ram: 5000 }),
        b: asOverhead({ cpu: 'PT0S', ram: 5000 }),
        expect: asOverhead({ cpu: 'PT0S', ram: 5000 }),
      },
    ];
    TEST_CASES.forEach((thisCase, index) =>
      when(`[t${index}] ${thisCase.description}`, () => {
        then('it is summed so', () => {
          expect(asMechOverheadSum({ a: thisCase.a, b: thisCase.b })).toEqual(
            thisCase.expect,
          );
        });
      }),
    );
  });
});
