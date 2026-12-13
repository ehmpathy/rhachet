import { given, then } from 'test-fns';

import { asRoleReposOfPackageJson } from './asRoleReposOfPackageJson';

describe('asRoleReposOfPackageJson', () => {
  const TEST_CASES: Array<{
    description: string;
    given: Parameters<typeof asRoleReposOfPackageJson>[0];
    expect: string[];
  }> = [
    {
      description: 'no package.json names no repo',
      given: { pkg: null },
      expect: [],
    },
    {
      description: 'a role package in dependencies names its repo',
      given: { pkg: { dependencies: { 'rhachet-roles-bhrain': '1.0.0' } } },
      expect: ['bhrain'],
    },
    {
      description: 'a role package in devDependencies names its repo',
      given: {
        pkg: { devDependencies: { 'rhachet-roles-ehmpathy': '1.0.0' } },
      },
      expect: ['ehmpathy'],
    },
    {
      description: 'a package of another name is not a role repo',
      given: {
        pkg: { dependencies: { rhachet: '1.0.0', 'test-fns': '1.0.0' } },
      },
      expect: [],
    },
    {
      description: 'a role package in both sections names its repo once',
      given: {
        pkg: {
          dependencies: { 'rhachet-roles-bhrain': '1.0.0' },
          devDependencies: { 'rhachet-roles-bhrain': '1.0.0' },
        },
      },
      expect: ['bhrain'],
    },
  ];

  TEST_CASES.forEach((thisCase, index) =>
    given(`[case${index + 1}] ${thisCase.description}`, () => {
      then('it names the expected repos', () => {
        expect(asRoleReposOfPackageJson(thisCase.given)).toEqual(
          thisCase.expect,
        );
      });
    }),
  );
});
