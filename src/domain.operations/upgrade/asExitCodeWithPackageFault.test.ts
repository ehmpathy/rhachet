import { asExitCodeWithPackageFault } from './asExitCodeWithPackageFault';

const TEST_CASES: Array<{
  description: string;
  given: Parameters<typeof asExitCodeWithPackageFault>[0];
  expected: 0 | 1 | 2;
}> = [
  {
    description: 'no fault keeps a clean exit',
    given: { exitCode: 0, hasPackageErrors: false },
    expected: 0,
  },
  {
    description: 'no fault keeps a human-fix exit',
    given: { exitCode: 2, hasPackageErrors: false },
    expected: 2,
  },
  {
    description: 'a fault turns a clean exit into a malfunction',
    given: { exitCode: 0, hasPackageErrors: true },
    expected: 1,
  },
  {
    description: 'a fault keeps a malfunction exit',
    given: { exitCode: 1, hasPackageErrors: true },
    expected: 1,
  },
  {
    description: 'a fault never masks a human-fix exit',
    given: { exitCode: 2, hasPackageErrors: true },
    expected: 2,
  },
];

describe('asExitCodeWithPackageFault', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(asExitCodeWithPackageFault(thisCase.given)).toEqual(
        thisCase.expected,
      );
    }),
  );
});
