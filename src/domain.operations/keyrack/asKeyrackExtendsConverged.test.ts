import { given, then } from 'test-fns';

import { asKeyrackExtendsConverged } from './asKeyrackExtendsConverged';

const DRIVER = '.agent/repo=bhrain/role=driver/keyrack.yml';
const MECHANIC = '.agent/repo=ehmpathy/role=mechanic/keyrack.yml';
const MANUAL = '.agent/repo=manual/role=entry/keyrack.yml';
const LENS = '.agent/repo=.this/role=persona.carol/keyrack.yml';

describe('asKeyrackExtendsConverged', () => {
  const TEST_CASES: Array<{
    description: string;
    given: Parameters<typeof asKeyrackExtendsConverged>[0];
    expect: string[];
  }> = [
    {
      description:
        'a role the set dropped leaves, when its package is installed',
      given: {
        extendsCurrent: [DRIVER, MECHANIC],
        roleKeyracks: [MECHANIC],
        reposInstalled: ['bhrain', 'ehmpathy'],
      },
      expect: [MECHANIC],
    },
    {
      description: 'a hand-added entry of no installed package is kept',
      given: {
        extendsCurrent: [MANUAL],
        roleKeyracks: [MECHANIC],
        reposInstalled: ['ehmpathy'],
      },
      expect: [MECHANIC, MANUAL],
    },
    {
      description: 'a .this role keyrack is kept, recorded or not',
      given: {
        extendsCurrent: [LENS, MECHANIC],
        roleKeyracks: [MECHANIC],
        reposInstalled: ['ehmpathy'],
      },
      expect: [LENS, MECHANIC],
    },
    {
      description: 'a path of another shape is kept',
      given: {
        extendsCurrent: ['keyracks/shared.yml'],
        roleKeyracks: [],
        reposInstalled: ['ehmpathy'],
      },
      expect: ['keyracks/shared.yml'],
    },
    {
      description:
        'a +x then -x leaves no x: an empty ask prunes every owned entry',
      given: {
        extendsCurrent: [DRIVER],
        roleKeyracks: [],
        reposInstalled: ['bhrain'],
      },
      expect: [],
    },
    {
      description: 'a converged set is unchanged, so a rerun writes naught',
      given: {
        extendsCurrent: [MECHANIC, MANUAL],
        roleKeyracks: [MECHANIC],
        reposInstalled: ['ehmpathy'],
      },
      expect: [MECHANIC, MANUAL],
    },
  ];

  TEST_CASES.forEach((thisCase, index) =>
    given(`[case${index + 1}] ${thisCase.description}`, () => {
      then('it converges to the expected extends', () => {
        expect(asKeyrackExtendsConverged(thisCase.given)).toEqual(
          thisCase.expect,
        );
      });
    }),
  );
});
