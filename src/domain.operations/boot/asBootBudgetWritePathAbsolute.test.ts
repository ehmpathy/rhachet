import { asBootBudgetWritePathAbsolute } from './asBootBudgetWritePathAbsolute';

const TEST_CASES = [
  {
    description: 'an absolute path stays as it is',
    given: { filePath: '/repo/.agent/a.md', cwd: '/elsewhere' },
    expect: '/repo/.agent/a.md',
  },
  {
    description: 'a relative path resolves against the cwd',
    given: { filePath: '.agent/a.md', cwd: '/repo' },
    expect: '/repo/.agent/a.md',
  },
  {
    description: 'dot segments resolve out',
    given: { filePath: './sub/../.agent/a.md', cwd: '/repo' },
    expect: '/repo/.agent/a.md',
  },
];

describe('asBootBudgetWritePathAbsolute', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asBootBudgetWritePathAbsolute(thisCase.given)).toEqual(
        thisCase.expect,
      );
    }),
  );
});
