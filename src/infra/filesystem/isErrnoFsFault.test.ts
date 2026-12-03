import { isErrnoFsFault } from './isErrnoFsFault';

const asErrno = (code: string): Error =>
  Object.assign(new Error(`errno ${code}`), { code });

const TEST_CASES = [
  {
    description: 'a permission fault is a disk answer',
    given: asErrno('EACCES'),
    expect: true,
  },
  {
    description: 'a path through a file is a disk answer',
    given: asErrno('ENOTDIR'),
    expect: true,
  },
  {
    description: 'a read-only disk is a disk answer',
    given: asErrno('EROFS'),
    expect: true,
  },
  {
    description:
      'an fs error shaped across a vm realm still reads (no instanceof)',
    given: { code: 'EPERM', message: 'errno EPERM' },
    expect: true,
  },
  {
    description: 'an errno outside the list is not a disk answer',
    given: asErrno('ECONNRESET'),
    expect: false,
  },
  {
    description: 'a logic defect with no code escapes',
    given: new TypeError('cannot read properties of undefined'),
    expect: false,
  },
  {
    description: 'a thrown string escapes',
    given: 'EACCES',
    expect: false,
  },
  {
    description: 'null escapes',
    given: null,
    expect: false,
  },
];

describe('isErrnoFsFault', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(isErrnoFsFault(thisCase.given)).toEqual(thisCase.expect);
    }),
  );
});
