import { given, then, when } from 'test-fns';

import type { MechSockEventAtTrigg } from '@src/domain.objects/mech/MechSockEventRecord';

import { getAllMechSockEventAtTriggs } from './getAllMechSockEventAtTriggs';

const KEPT: MechSockEventAtTrigg = {
  status: 'kept',
  tries: 0,
  cause: null,
  invocation: null,
};

/** the skills in the order they are listed, for triggs of these ids, written in this order */
const getAllSkills = (triggs: [trigg8: string, skill: string | null][]) =>
  getAllMechSockEventAtTriggs({
    event: {
      triggs: Object.fromEntries(
        triggs.flatMap(([trigg8]) => [[trigg8, KEPT] as const]),
      ),
    },
    skillOf: ({ trigg8 }) =>
      triggs.find(([one]) => one === trigg8)?.[1] ?? null,
  }).flatMap(({ skill }) => [skill]);

describe('getAllMechSockEventAtTriggs', () => {
  given('[case1] an event of two triggs, whose ids are random', () => {
    when('[t0] the id of the second is all digits', () => {
      then('the order is by skill, as for any other id', () => {
        const skills = ['skill://git.review', 'skill://sail.log'];
        expect(
          getAllSkills([
            ['5c1f09aa', 'skill://git.review'],
            ['73110942', 'skill://sail.log'],
          ]),
        ).toEqual(skills);
        expect(
          getAllSkills([
            ['5c1f09aa', 'skill://git.review'],
            ['a3110942', 'skill://sail.log'],
          ]),
        ).toEqual(skills);
      });
    });
    when('[t1] one is gone, and its id is all digits', () => {
      then('it is last', () => {
        expect(
          getAllSkills([
            ['5c1f09aa', 'skill://git.review'],
            ['73110942', null],
          ]),
        ).toEqual(['skill://git.review', null]);
      });
    });
  });
});
