import { given, then, when } from 'test-fns';

import { genMockKeyrackKeyGrant } from '@src/.test/assets/genMockKeyrackKeyGrant';
import type { KeyrackGrantAttempt } from '@src/domain.objects/keyrack/KeyrackGrantAttempt';

import { asKeyrackAttemptSlug } from '../asKeyrackAttemptSlug';
import { getAllKeyrackAttemptsForOrg } from './getAllKeyrackAttemptsForOrg';

/**
 * .what = unit test for the attempt org filter
 * .why = proves a real org's filter keeps the `@all` answer to a demand, a filter on `@all` keeps
 *        `@all` alone, and a filter of null keeps every attempt
 */
const asAbsent = (slug: string): KeyrackGrantAttempt => ({
  status: 'absent',
  slug,
  message: 'does not exist',
  fix: 'rhx keyrack set ...',
});

const asGranted = (slug: string): KeyrackGrantAttempt => ({
  status: 'granted',
  grant: genMockKeyrackKeyGrant({ slug }),
});

// the production shape of a repo sweep: a granted @all answer (shots 3 and 4) beside absent demands
const ATTEMPTS = [
  asAbsent('testorg.test.KEY_A'),
  asGranted('@all.test.KEY_B'),
  asGranted('@all.all.KEY_D'),
  asAbsent('otherorg.test.KEY_C'),
];

const CASES = [
  {
    description: 'a real org keeps its own slugs and the @all answers',
    org: 'testorg',
    expect: ['testorg.test.KEY_A', '@all.test.KEY_B', '@all.all.KEY_D'],
  },
  {
    description: '@all keeps the @all slugs alone',
    org: '@all',
    expect: ['@all.test.KEY_B', '@all.all.KEY_D'],
  },
  {
    description: 'null keeps every attempt',
    org: null,
    expect: [
      'testorg.test.KEY_A',
      '@all.test.KEY_B',
      '@all.all.KEY_D',
      'otherorg.test.KEY_C',
    ],
  },
];

describe('getAllKeyrackAttemptsForOrg', () => {
  given(
    '[case1] a repo sweep of absent demands and granted @all answers',
    () => {
      when('[t0] the attempts are filtered by an org', () => {
        CASES.forEach((thisCase) =>
          then(thisCase.description, () => {
            const attempts = getAllKeyrackAttemptsForOrg({
              attempts: ATTEMPTS,
              org: thisCase.org,
            });
            expect(
              attempts.flatMap((attempt) => [
                asKeyrackAttemptSlug({ attempt }),
              ]),
            ).toEqual(thisCase.expect);
          }),
        );
      });
    },
  );
});
