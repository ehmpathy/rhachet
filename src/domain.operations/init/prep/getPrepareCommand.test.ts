import { getPrepareCommand } from './getPrepareCommand';

const TEST_CASES = [
  {
    description: 'one role',
    given: { roles: ['mechanic'], pkgName: 'my-app' },
    expect: 'rhachet init --roles mechanic',
  },
  {
    description: 'three roles, with a space between',
    given: { roles: ['a', 'b', 'c'], pkgName: 'my-app' },
    expect: 'rhachet init --roles a b c',
  },
  {
    description: 'a repo of roles is built first',
    given: { roles: ['mechanic', 'behaver'], pkgName: 'rhachet-roles-demo' },
    expect: 'npm run build && rhachet init --roles mechanic behaver',
  },
  {
    description: 'a repo of brains is built first',
    given: { roles: ['mechanic'], pkgName: 'rhachet-brains-demo' },
    expect: 'npm run build && rhachet init --roles mechanic',
  },
  {
    description: 'a package with no name is not',
    given: { roles: ['mechanic'], pkgName: null },
    expect: 'rhachet init --roles mechanic',
  },
  {
    description: 'a repo that links itself is built first',
    given: {
      roles: ['mechanic', 'behaver'],
      pkgName: 'rhachet',
      devDependencies: { rhachet: 'link:.' },
    },
    expect: 'npm run build && rhachet init --roles mechanic behaver',
  },
  {
    description: 'so is one that has itself by file:.',
    given: {
      roles: ['mechanic'],
      pkgName: 'rhachet',
      devDependencies: { rhachet: 'file:.' },
    },
    expect: 'npm run build && rhachet init --roles mechanic',
  },
  {
    description: 'one that has a release of itself is not',
    given: {
      roles: ['mechanic'],
      pkgName: 'rhachet',
      devDependencies: { rhachet: '1.37.9' },
    },
    expect: 'rhachet init --roles mechanic',
  },
];

describe('getPrepareCommand', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(getPrepareCommand(thisCase.given)).toEqual(thisCase.expect);
    }),
  );
});
