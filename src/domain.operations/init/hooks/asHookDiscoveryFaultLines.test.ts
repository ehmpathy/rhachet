import {
  asHookDiscoveryFaultLines,
  type HookDiscoveryFault,
} from './asHookDiscoveryFaultLines';

const fault: HookDiscoveryFault = {
  ...{ repoSlug: 'surfschool', roleSlug: 'surfer', phase: 'load' },
  error: new Error(
    "Cannot find module 'rhachet-roles-surfschool'\nRequire stack:\n- /tree/package.json",
  ),
  ...{ hooks: 'spared', packageAbsent: null },
};
const PACKAGE = 'rhachet-roles-surfschool';

const CASES: {
  description: string;
  given: HookDiscoveryFault[];
  installer: string;
  has: string[];
}[] = [
  {
    description: 'a package that is there, and won’t load',
    given: [fault],
    installer: 'pnpm',
    has: ['solve = rhx upgrade --roles surfschool/surfer'],
  },
  {
    description: 'one not installed, in a repo of npm',
    given: [{ ...fault, packageAbsent: PACKAGE }],
    installer: 'npm',
    has: [
      'is not installed here',
      'are left as they were',
      'solve = npm install',
    ],
  },
  {
    description: 'one not installed, that package.json does not ask for',
    given: [{ ...fault, hooks: 'dropped', packageAbsent: PACKAGE }],
    installer: 'pnpm',
    has: ['then pnpm install', 'rhx init --roles -surfer'],
  },
  {
    description: 'one of each',
    given: [
      fault,
      { ...fault, roleSlug: 'diver', packageAbsent: PACKAGE },
      {
        ...{ ...fault, roleSlug: 'rower', phase: 'find', hooks: 'dropped' },
        error: new Error('role rower not found in registry surfschool'),
      },
    ],
    installer: 'pnpm',
    has: ['hooks left as they were = surfschool/surfer'],
  },
];

describe('asHookDiscoveryFaultLines', () => {
  for (const thisCase of CASES)
    test(thisCase.description, () => {
      const text = asHookDiscoveryFaultLines({
        faults: thisCase.given,
        installer: thisCase.installer,
      }).join('\n');
      for (const words of thisCase.has) expect(text).toContain(words);

      // no list of files that asked for it
      expect(text).not.toContain('Require stack');
      expect(text).toMatchSnapshot();
    });
});
