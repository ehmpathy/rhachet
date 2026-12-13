import { given, then } from 'test-fns';

import { getPrepareCommand } from './getPrepareCommand';

describe('getPrepareCommand', () => {
  const cases: Array<{
    description: string;
    given: Parameters<typeof getPrepareCommand>[0];
    expected: string;
  }> = [
    {
      description: 'a consumer repo gets a bare rhachet init',
      given: { pkgName: 'my-app', devDependencies: null },
      expected: 'rhachet init',
    },
    {
      description: 'a null pkg name gets a bare rhachet init',
      given: { pkgName: null, devDependencies: null },
      expected: 'rhachet init',
    },
    {
      description: 'a rhachet-roles-* repo builds first',
      given: { pkgName: 'rhachet-roles-ehmpathy', devDependencies: null },
      expected: 'npm run build && rhachet init',
    },
    {
      description: 'a rhachet-brains-* repo builds first',
      given: { pkgName: 'rhachet-brains-anthropic', devDependencies: null },
      expected: 'npm run build && rhachet init',
    },
    {
      description: 'a self-ref via link:. builds first',
      given: { pkgName: 'rhachet', devDependencies: { rhachet: 'link:.' } },
      expected: 'npm run build && rhachet init',
    },
    {
      description: 'a self-ref via file:. builds first',
      given: { pkgName: 'rhachet', devDependencies: { rhachet: 'file:.' } },
      expected: 'npm run build && rhachet init',
    },
    {
      description: 'a pinned devDep of itself is no self-ref',
      given: { pkgName: 'rhachet', devDependencies: { rhachet: '1.37.9' } },
      expected: 'rhachet init',
    },
  ];

  cases.forEach((thisCase, index) =>
    given(`[case${index + 1}] ${thisCase.description}`, () => {
      then('the command matches', () => {
        expect(getPrepareCommand(thisCase.given)).toEqual(thisCase.expected);
      });
    }),
  );
});
