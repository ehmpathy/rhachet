import { ConstraintError, MalfunctionError } from 'helpful-errors';

import { asAwsSsoTokenWriteError } from './asAwsSsoTokenWriteError';

/** an fs error with the errno node gives it */
const genErrnoError = (input: { code: string | null }): Error =>
  Object.assign(new Error(`${input.code ?? 'no errno'}: the write failed`), {
    code: input.code ?? undefined,
  });

const PATH = '/home/acme/.aws/sso/cache/abc.json';

const TEST_CASES = [
  {
    description: 'a path this user may not write is the caller to fix',
    given: { code: 'EACCES' },
    expect: { class: ConstraintError, message: 'could not be written' },
  },
  {
    description: 'a full disk is the caller to fix',
    given: { code: 'ENOSPC' },
    expect: { class: ConstraintError, message: 'could not be written' },
  },
  {
    description: 'a read-only mount is the caller to fix',
    given: { code: 'EROFS' },
    expect: { class: ConstraintError, message: 'could not be written' },
  },
  {
    description: 'an errno no user fix cures is a malfunction',
    given: { code: 'EIO' },
    expect: { class: MalfunctionError, message: 'the token write failed' },
  },
  {
    description:
      'a fault with no errno is a malfunction, never a permissions fix',
    given: { code: null },
    expect: { class: MalfunctionError, message: 'the token write failed' },
  },
];

describe('asAwsSsoTokenWriteError', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const error = asAwsSsoTokenWriteError({
        error: genErrnoError({ code: thisCase.given.code }),
        profileName: 'acme.dev',
        path: PATH,
      });
      expect(error).toBeInstanceOf(thisCase.expect.class);
      expect(error.message).toContain(thisCase.expect.message);
      expect(error.message).toContain(PATH);
      // the lib target types no `cause` on Error; read the own field the constructor sets
      expect(
        Object.getOwnPropertyDescriptor(error, 'cause')?.value,
      ).toBeInstanceOf(Error);
    }),
  );

  // .note = the curable frame is also snapped end to end in invokeAwsSsoDeviceLogin case18; the
  //         malfunction frame is snapped here alone, since no real fs yields an EIO to a test
  //         without root
  [
    { description: 'the curable frame', code: 'EACCES' },
    { description: 'the malfunction frame, on an errno', code: 'EIO' },
    { description: 'the malfunction frame, with no errno', code: null },
  ].forEach((thisCase) =>
    test(`${thisCase.description} matches snapshot`, () => {
      const error = asAwsSsoTokenWriteError({
        error: genErrnoError({ code: thisCase.code }),
        profileName: 'acme.dev',
        path: PATH,
      });
      expect({
        class: error.constructor.name,
        message: error.message,
      }).toMatchSnapshot();
    }),
  );

  test('the curable error names the fix; the malfunction does not send the caller to it', () => {
    const curable = asAwsSsoTokenWriteError({
      error: genErrnoError({ code: 'EACCES' }),
      profileName: 'acme.dev',
      path: PATH,
    });
    const defect = asAwsSsoTokenWriteError({
      error: genErrnoError({ code: 'EIO' }),
      profileName: 'acme.dev',
      path: PATH,
    });
    expect(curable.message).toContain('writable by this user');
    expect(defect.message).not.toContain('writable by this user');
  });
});
