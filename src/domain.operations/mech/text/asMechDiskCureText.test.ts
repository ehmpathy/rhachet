import { asMechDiskCureText } from './asMechDiskCureText';

const TEST_CASES = [
  {
    description: 'a full disk',
    given: { cause: 'ENOSPC: no space left on device, write' },
    expect: { output: 'clear space on that disk' },
  },
  {
    description: 'a quota that is spent',
    given: { cause: 'EDQUOT: quota exceeded, write' },
    expect: { output: 'clear space on that disk' },
  },
  {
    description: 'a dir with no right to write in it',
    given: { cause: "EACCES: permission denied, open '/tide/a: b'" },
    expect: { output: 'make that dir one you may write in' },
  },
  {
    description: 'a disk that is mounted to read alone',
    given: { cause: 'EROFS: read-only file system, mkdir' },
    expect: { output: 'make that dir one you may write in' },
  },
  {
    description: 'any other',
    given: { cause: 'ENOTDIR: not a directory, mkdir' },
    expect: { output: 'mend what that cause names' },
  },
];

describe('asMechDiskCureText', () => {
  TEST_CASES.forEach((thisCase) =>
    it(thisCase.description, () => {
      expect(asMechDiskCureText(thisCase.given)).toEqual(
        thisCase.expect.output,
      );
    }),
  );
});
