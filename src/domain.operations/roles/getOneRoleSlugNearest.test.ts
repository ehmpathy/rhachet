import { given, then } from 'test-fns';

import { getOneRoleSlugNearest } from './getOneRoleSlugNearest';

describe('getOneRoleSlugNearest', () => {
  const TEST_CASES: Array<{
    description: string;
    given: Parameters<typeof getOneRoleSlugNearest>[0];
    expect: string | null;
  }> = [
    {
      description: 'a one-letter typo of a lens finds the lens',
      given: { role: 'persona.carl', candidates: ['any', 'persona.carol'] },
      expect: 'persona.carol',
    },
    {
      description: 'a swapped pair of letters finds the role',
      given: { role: 'mechainc', candidates: ['driver', 'mechanic'] },
      expect: 'mechanic',
    },
    {
      description: 'a word far from every candidate finds none',
      given: { role: 'ghost', candidates: ['mechanic', 'persona.carol'] },
      expect: null,
    },
    {
      description:
        'a shared prefix alone is no typo: persona.nonesuch never finds persona.carol',
      given: { role: 'persona.nonesuch', candidates: ['persona.carol'] },
      expect: null,
    },
    {
      description: 'no candidates finds none',
      given: { role: 'mechanic', candidates: [] },
      expect: null,
    },
    {
      description: 'the exact slug is never its own suggestion',
      given: { role: 'mechanic', candidates: ['mechanic'] },
      expect: null,
    },
  ];

  TEST_CASES.forEach((thisCase, index) =>
    given(`[case${index + 1}] ${thisCase.description}`, () => {
      then('it names the expected nearest slug', () => {
        expect(getOneRoleSlugNearest(thisCase.given)).toEqual(thisCase.expect);
      });
    }),
  );
});
