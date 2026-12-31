import { given, then, when } from 'test-fns';

import { asCommandFileNames } from './asCommandFileNames';

const TEST_CASES = [
  {
    description: 'linux, the bare name only',
    given: { command: 'aws', platform: 'linux', pathext: null },
    expected: ['aws'],
  },
  {
    description: 'darwin ignores a PATHEXT it was handed',
    given: { command: 'aws', platform: 'darwin', pathext: '.EXE' },
    expected: ['aws'],
  },
  {
    description: 'win32 with PATHEXT, one name per suffix, lowercased',
    given: { command: 'aws', platform: 'win32', pathext: '.EXE;.CMD' },
    expected: ['aws', 'aws.exe', 'aws.cmd'],
  },
  {
    description: 'win32 with no PATHEXT, the windows default set',
    given: { command: 'aws', platform: 'win32', pathext: null },
    expected: ['aws', 'aws.com', 'aws.exe', 'aws.bat', 'aws.cmd'],
  },
  {
    description: 'win32 with empty segments, they are dropped',
    given: { command: 'aws', platform: 'win32', pathext: ';.EXE;;' },
    expected: ['aws', 'aws.exe'],
  },
] as const;

describe('asCommandFileNames', () => {
  TEST_CASES.map((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the file names are cast', () => {
        then('they match the platform', () => {
          expect(asCommandFileNames(thisCase.given)).toEqual(thisCase.expected);
        });
      });
    }),
  );
});
