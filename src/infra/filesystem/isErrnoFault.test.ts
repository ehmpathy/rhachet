import { given, then } from 'test-fns';

import { isErrnoFault } from './isErrnoFault';

const TEST_CASES = [
  {
    description: 'an fs error with an errno code is an fs fault',
    given: {
      error: Object.assign(new Error('EISDIR: illegal op'), { code: 'EISDIR' }),
    },
    expect: { output: true },
  },
  {
    description: 'a cross-realm fs error (no Error prototype) is an fs fault',
    given: { error: { code: 'EACCES', message: 'EACCES: permission denied' } },
    expect: { output: true },
  },
  {
    description: 'a code defect (TypeError, no code) is not an fs fault',
    given: { error: new TypeError('x is not a function') },
    expect: { output: false },
  },
  {
    description: 'an error whose code is not a string is not an fs fault',
    given: { error: Object.assign(new Error('odd'), { code: 42 }) },
    expect: { output: false },
  },
  {
    description: 'a non-object throw is not an fs fault',
    given: { error: 'a bare string' },
    expect: { output: false },
  },
  {
    description: 'null is not an fs fault',
    given: { error: null },
    expect: { output: false },
  },
];

describe('isErrnoFault', () => {
  for (const thisCase of TEST_CASES)
    given(thisCase.description, () => {
      then(`returns ${thisCase.expect.output}`, () => {
        expect(isErrnoFault(thisCase.given.error)).toEqual(
          thisCase.expect.output,
        );
      });
    });
});
