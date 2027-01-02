import { isSkippableProcError } from './isSkippableProcError';

const TEST_CASES = [
  { given: 'ENOENT', expect: true },
  { given: 'ESRCH', expect: true },
  { given: 'EACCES', expect: true },
  { given: 'EIO', expect: false },
  { given: undefined, expect: false },
];

describe('isSkippableProcError', () => {
  for (const one of TEST_CASES)
    test(`an error with the code ${one.given}`, () => {
      const error = Object.assign(new Error('a read'), { code: one.given });
      expect(isSkippableProcError(error)).toEqual(one.expect);
    });

  test('no error at all', () => {
    expect(isSkippableProcError(null)).toEqual(false);
  });
});
