import { given, then } from 'test-fns';

import { asExitCodeWithMalfunction } from './asExitCodeWithMalfunction';

const TEST_CASES = [
  {
    description: 'a clean step exits 0',
    given: { exitCode: 0 as const, isMalfunctioned: false },
    expect: 0,
  },
  {
    description: 'a malfunction alone exits 1',
    given: { exitCode: 0 as const, isMalfunctioned: true },
    expect: 1,
  },
  {
    description: 'a constraint failure keeps its 2, malfunction or not',
    given: { exitCode: 2 as const, isMalfunctioned: true },
    expect: 2,
  },
  {
    description: 'a malfunction already named keeps its 1',
    given: { exitCode: 1 as const, isMalfunctioned: true },
    expect: 1,
  },
  {
    description: 'a constraint failure with no malfunction keeps its 2',
    given: { exitCode: 2 as const, isMalfunctioned: false },
    expect: 2,
  },
];

describe('asExitCodeWithMalfunction', () => {
  given('[case1] each pair of exit code and malfunction', () => {
    TEST_CASES.forEach((testCase) =>
      then(testCase.description, () => {
        expect(asExitCodeWithMalfunction(testCase.given)).toEqual(
          testCase.expect,
        );
      }),
    );
  });
});
